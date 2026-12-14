import "server-only";

import { and, asc, desc, eq, gte, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { del, get, put } from "@vercel/blob";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

import { generatedContentHashMatches } from "@/lib/ai/content-hash";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { invalidateMaintenanceCache, MAINTENANCE_MESSAGE_KEY, MAINTENANCE_MODE_KEY } from "@/lib/maintenance";
import { publishedContentChildUrl } from "@/lib/notifications/publish";
import { publishEventKey } from "@/lib/notifications/idempotency";
import { isSelfSignupGuardianEmail } from "@/lib/student-signup/link";
import { resolveAiProvider } from "@/services/ai-provider";
import {
  getActiveChildIds,
  getActiveChildParentUserIds,
  getActiveParentUserIds,
  getLessonAudienceRecipients,
  notifyPublishedContent,
  type ContentNotificationSummary,
} from "@/services/content-notifications";
import { sendPushToChildren, sendPushToUsers } from "@/services/push";
import {
  achievements,
  adminPermissions,
  adminSetupTokens,
  aiConversations,
  aiGeneratedContent,
  aiGenerationJobs,
  aiMessages,
  aiSafetyEvents,
  auditLogs,
  childAccountRequests,
  childCredentials,
  childSessions,
  children,
  classes,
  dataDeletionRequests,
  deletionCompletions,
  featureFlags,
  lessonClasses,
  lessonCurriculumMap,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonProgress,
  lessonResources,
  lessonSections,
  lessons,
  notifications,
  parentProfiles,
  quizAttempts,
  quizzes,
  resourceAssets,
  rolePermissions,
  roles,
  sessions,
  studentAchievements,
  studentLevels,
  studentNotifications,
  subjects,
  systemSettings,
  teacherClassLinks,
  userRoles,
  users,
} from "@/lib/db/schema";
import { generateToken, hashPassword, hashToken, isCompromisedPassword } from "@/lib/security/password";
import { sendAdminSetupEmail } from "@/services/email";
import { sendDeveloperBroadcastEmail } from "@/services/email";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext, ListResult, Pagination } from "@/lib/developer/dto";
import { DEVELOPER_NOTIFICATION_SENDER } from "@/lib/notifications/brand";
import {
  notificationAttachmentsSchema,
  type NotificationAttachment,
} from "@/lib/notifications/attachments";

/**
 * Developer back-office service.
 *
 * Every DTO below is built from an explicit column list. Password, PIN and
 * session-token hashes are never selected, and configuration values with
 * sensitive key names are replaced with `{ redacted: true }`.
 */

const SENSITIVE_KEY = /secret|token|password|api_key|apikey|authorization/i;
const MAX_ASSET_BYTES = 2 * 1024 * 1024;
const ALLOWED_ASSET_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "video/mp4",
]);
const SETTING_ALLOWLIST = new Set([
  "child_eligibility_policy",
  "support_email",
  "maintenance_message",
  MAINTENANCE_MODE_KEY,
]);

/**
 * Tables a full reset must keep so the developer can still sign in afterwards.
 * Everything else, including lessons, learners and audit history, is wiped.
 */
const RESET_PRESERVED_TABLES = new Set([
  "users",
  "roles",
  "user_roles",
  "sessions",
  "admin_permissions",
  "role_permissions",
  "permission_definitions",
  "super_admin_mfa",
  "system_settings",
  "__drizzle_migrations",
]);

/** A short, readable roll-up shown before a reset is confirmed. */
const RESET_PREVIEW_TABLES = [
  "parent_profiles",
  "children",
  "child_credentials",
  "lessons",
  "quizzes",
  "quiz_attempts",
  "ai_generation_jobs",
  "game_sessions",
  "notifications",
  "audit_logs",
  "resource_assets",
  "certificates",
] as const;
const USER_STATUSES = new Set(["active", "suspended", "inactive", "pending"]);

export type DeveloperNavCounts = {
  pendingDeletionRequests: number;
  aiPendingReview: number;
  unresolvedSafetyEvents: number;
  unreadNotifications: number;
  unreadSupportMessages: number;
  draftLessons: number;
  pendingChildRequests: number;
  auditLogsTotal: number;
};

export type DeveloperDashboard = {
  counts: DeveloperNavCounts;
  stats: {
    parentAccounts: number;
    studentProfiles: number;
    activeStudents: number;
    suspendedAccounts: number;
    totalLessons: number;
    publishedLessons: number;
    draftLessons: number;
    totalQuizzes: number;
    aiGenerationJobs: number;
  };
  recentActivity: Array<{
    id: string;
    actorType: string;
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: Date;
    summary: string;
  }>;
};

export type AnalyticsTotals = {
  parents: number;
  children: number;
  lessons: number;
  aiJobs: number;
  completedLessons: number;
  quizAttempts: number;
};

export type DeveloperAnalytics = {
  totals: AnalyticsTotals;
  byDay: Array<{
    date: string;
    label: string;
    parents: number;
    children: number;
    lessons: number;
    aiJobs: number;
  }>;
  topSubjects: Array<{
    id: string;
    name: string;
    lessons: number;
    completedLessons: number;
  }>;
};

export type AdminListInput = {
  page: number;
  pageSize: number;
  search: string;
  filter: string;
};

export type LinkedChildDto = {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  status: string;
  ageGroupCode: string;
  schoolClass: string;
};

export type DeletionRequestDto = {
  id: string;
  status: string;
  reason: string | null;
  requestedAt: Date;
  processedAt: Date | null;
};

export type UserDto = {
  id: string;
  email: string;
  fullName: string | null;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  roles: string[];
  children: LinkedChildDto[];
  deletionRequests: DeletionRequestDto[];
};

export type UserDetailDto = UserDto & {
  parentProfileId: string | null;
  permissions: string[];
};

export type DeletionDecisionResult = {
  ok: true;
  requestId: string;
  userId: string;
  decision: "approved" | "rejected";
  status: string;
};

export type StudentDto = {
  id: string;
  firstName: string;
  lastName: string | null;
  fullName: string;
  username: string | null;
  dateOfBirth: string;
  ageYears: number;
  ageGroupCode: string;
  gender: string | null;
  schoolClass: string;
  status: string;
  avatarId: string;
  parentId: string;
  parentName: string | null;
  parentEmail: string | null;
  createdAt: Date;
};

export type LessonProgressDto = {
  lessonId: string;
  lessonTitle: string;
  status: string;
  progressPercent: number;
  startedAt: Date | null;
  completedAt: Date | null;
};

export type StudentAchievementDto = {
  id: string;
  code: string;
  title: string;
  unlockedAt: Date;
};

export type StudentDetailDto = StudentDto & {
  progress: LessonProgressDto[];
  achievements: StudentAchievementDto[];
  level: number;
  xpTotal: number;
  xpToNext: number;
  stars: number;
};

export type LessonWorkflowDto = {
  id: string;
  status: string;
  isPublished: boolean;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  archivedAt: Date | null;
  /** Present when a publish explicitly requested family notifications. */
  notification?: ContentNotificationSummary | null;
};

export type LessonSectionInput = {
  position: number;
  title: string;
  content?: string;
  examples?: string[];
  exercises?: Array<{ prompt: string; expectedAnswer?: string }>;
  /** Serving URLs returned by createResourceAsset; may also appear in content. */
  resourceUrls?: string[];
  /** Full resource rows, used by the section editor to preserve external links. */
  resources?: Array<{ type: string; url: string; title?: string }>;
};

export type LessonSectionDto = {
  id: string;
  lessonId: string;
  position: number;
  title: string;
  content: string | null;
  examples: string[];
  resources: Array<{ id: string; type: string; url: string; title: string | null }>;
  exercises: Array<{ id: string; position: number; prompt: string; expectedAnswer: string | null }>;
  createdAt: Date;
};

export type LessonReadinessCheck = {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
  required: boolean;
};

export type LessonReadinessDto = {
  ready: boolean;
  checks: LessonReadinessCheck[];
};

export type DuplicateLessonDto = {
  id: string;
  code: string;
  title: string;
  sectionCount: number;
  objectiveCount: number;
  mappingCount: number;
  resourceCount: number;
  exerciseCount: number;
};

export type ResourceAssetDto = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
};

export type StoredAssetDto = {
  mimeType: string;
  contentBase64: string;
  blobUrl: string | null;
};

export type ResourceAssetInput = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
};

export type AiConversationDto = {
  id: string;
  userId: string;
  userEmail: string | null;
  childId: string;
  childName: string | null;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
  lastMessageAt: Date | null;
};

export type AiMessageDto = {
  id: string;
  role: string;
  content: string;
  modelName: string | null;
  createdAt: Date;
};

export type AiConversationDetailDto = AiConversationDto & {
  provider?: string;
  messages: AiMessageDto[];
};

export type AiSafetyEventDto = {
  id: string;
  userId: string;
  userEmail: string | null;
  eventType: string;
  severity: string;
  details: Record<string, unknown>;
  resolved: boolean;
  createdAt: Date;
};

export type AiGeneratedContentReviewDto = {
  id: string;
  jobId: string;
  contentType: string;
  reviewStatus: string;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  content: unknown;
  metadata: unknown;
};

export type RedactedDto = { redacted: true };

export type SystemSettingDto = {
  id: string;
  key: string;
  value: string;
  createdAt: Date;
  updatedAt: Date;
};

export type FeatureFlagDto = {
  id: string;
  key: string;
  enabled: boolean;
  rolloutPercent: number;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DeveloperSettingsDto = {
  settings: Array<SystemSettingDto | RedactedDto>;
  featureFlags: Array<FeatureFlagDto | RedactedDto>;
};

export type BroadcastAudience =
  | "all_active_parents"
  | "all_active_students"
  | "all_families";

export type BroadcastNotificationInput = {
  title: string;
  body?: string;
  type?: string;
  userId?: string;
  attachments?: NotificationAttachment[];
  sendEmail?: boolean;
  includeLearnerFamilies?: boolean;
  ctaLabel?: string;
  ctaUrl?: string;
  /** Defaults to parents only; ignored when a `userId` is supplied. */
  audience?: BroadcastAudience;
};

export type BroadcastResult = {
  ok: true;
  sent: number;
  audience: BroadcastAudience | "single_user";
  userId?: string;
  /** Accounts written to, split by inbox. */
  parentCount: number;
  childCount: number;
  emailSent: number;
  emailFailed: number;
  emailSkipped: number;
  emailRecipients: number;
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function asDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function redactConfig(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactConfig);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? { redacted: true } : redactConfig(item),
      ]),
    );
  }
  return value;
}

function buildPagination(total: number, input: AdminListInput): Pagination {
  const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
  const page = Math.min(Math.max(1, input.page), totalPages);
  return { page, pageSize: input.pageSize, total, totalPages };
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateLabel(key: string): string {
  const date = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return key;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function summaryForAudit(row: {
  action: string;
  entityType: string;
  entityId: string;
  details: unknown;
}): string {
  const details = parseJsonObject(row.details);
  const action = row.action
    .replace(/^developer\./, "")
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const parts = [action || "Developer action"];
  for (const key of ["status", "previousStatus", "decision", "permissionCode", "title", "key", "fileName"]) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) {
      parts.push(key === "previousStatus" ? `from ${value}` : value);
    }
  }
  parts.push(`${row.entityType} ${row.entityId.slice(0, 8)}`);
  return parts.join(" · ");
}

function notFound(entity: string): never {
  throw new AuthError("not_found", `${entity} not found.`);
}

function invalid(message: string): never {
  throw new AuthError("invalid_input", message);
}

function broadcastCtaUrl(value: string | undefined, fallback: string): string {
  const candidate = value?.trim();
  if (!candidate) return fallback;
  if (candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\")) {
    return candidate;
  }
  try {
    const url = new URL(candidate);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    invalid("The action link must be an in-app path or a secure HTTPS URL.");
  }
  invalid("The action link must be an in-app path or a secure HTTPS URL.");
}

async function requireLesson(lessonId: string): Promise<void> {
  const [lesson] = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson) notFound("Lesson");
}

async function requireUser(userId: string): Promise<void> {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) notFound("User");
}

/** Contact messages delivered to the signed-in developer's notification inbox. */
export async function getSupportMessages(userId?: string) {
  const rows = await db
    .select({
      id: notifications.id,
      userId: notifications.userId,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      read: notifications.read,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(
      userId
        ? and(eq(notifications.type, "contact"), eq(notifications.userId, userId))
        : eq(notifications.type, "contact"),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(100);
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    body: row.body,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Marks this developer's unread contact messages as reviewed. */
export async function markSupportMessagesRead(userId: string): Promise<number> {
  const where = and(
    eq(notifications.userId, userId),
    eq(notifications.type, "contact"),
    eq(notifications.read, false),
  );
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(notifications)
    .where(where);
  const count = toNumber(row?.value);
  if (count === 0) return 0;

  await db.update(notifications).set({ read: true, readAt: new Date() }).where(where);
  return count;
}

/**
 * Marks every unread notification in the platform as read from the developer
 * notification records panel, which lists rows for all accounts. Returns the
 * number of notifications that were flipped so callers can report accurate
 * progress.
 */
export async function markAllDeveloperNotificationsRead(): Promise<number> {
  const [result] = await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(eq(notifications.read, false));
  return Number(result?.affectedRows ?? 0);
}

/** Marks or unmarks the selected notification rows shown in the developer panel. */
export async function bulkSetDeveloperNotificationsRead(ids: string[], read: boolean): Promise<number> {
  if (ids.length === 0) return 0;
  const [result] = await db
    .update(notifications)
    .set({ read, readAt: read ? new Date() : null })
    .where(inArray(notifications.id, ids));
  return Number(result?.affectedRows ?? 0);
}

export async function bulkDeleteDeveloperNotifications(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const [result] = await db.delete(notifications).where(inArray(notifications.id, ids));
  return Number(result?.affectedRows ?? 0);
}

/** Marks only the selected contact messages as reviewed. */
export async function markSupportMessagesReadByIds(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const [result] = await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.type, "contact"),
        eq(notifications.read, false),
        inArray(notifications.id, ids),
      ),
    );
  return Number(result?.affectedRows ?? 0);
}

/** Counts used by navigation badges and dashboard quick actions. */
export async function getDeveloperNavCounts(userId?: string): Promise<DeveloperNavCounts> {
  const [deletion, aiReview, safety, notificationRow, drafts, audit, supportRow, childRequests] = await Promise.all([
    db
      .select({ value: sql<number>`count(*)` })
      .from(dataDeletionRequests)
      .where(eq(dataDeletionRequests.status, "pending")),
    db
      .select({ value: sql<number>`count(*)` })
      .from(aiGeneratedContent)
      .where(eq(aiGeneratedContent.reviewStatus, "draft")),
    db
      .select({ value: sql<number>`count(*)` })
      .from(aiSafetyEvents)
      .where(eq(aiSafetyEvents.resolved, false)),
    db
      .select({ value: sql<number>`count(*)` })
      .from(notifications)
      .where(eq(notifications.read, false)),
    db
      .select({ value: sql<number>`count(*)` })
      .from(lessons)
      .where(eq(lessons.status, "draft")),
    db.select({ value: sql<number>`count(*)` }).from(auditLogs),
    db
      .select({ value: sql<number>`count(*)` })
      .from(notifications)
      .where(
        and(
          eq(notifications.type, "contact"),
          eq(notifications.userId, userId ?? ""),
          eq(notifications.read, false),
        ),
      ),
    db
      .select({ value: sql<number>`count(*)` })
      .from(childAccountRequests)
      .where(eq(childAccountRequests.status, "pending")),
  ]);

  return {
    pendingDeletionRequests: toNumber(deletion[0]?.value),
    aiPendingReview: toNumber(aiReview[0]?.value),
    unresolvedSafetyEvents: toNumber(safety[0]?.value),
    unreadNotifications: toNumber(notificationRow[0]?.value),
    unreadSupportMessages: toNumber(supportRow[0]?.value),
    draftLessons: toNumber(drafts[0]?.value),
    pendingChildRequests: toNumber(childRequests[0]?.value),
    auditLogsTotal: toNumber(audit[0]?.value),
  };
}

/** Dashboard counters and the 12 most recent audit entries. */
export async function getDeveloperDashboard(): Promise<DeveloperDashboard> {
  const counts = await getDeveloperNavCounts();
  const [
    parentRow,
    studentRow,
    activeStudentRow,
    suspendedRow,
    lessonRow,
    publishedLessonRow,
    draftLessonRow,
    quizRow,
    jobRow,
    auditRows,
  ] = await Promise.all([
    db
      .select({ value: sql<number>`count(distinct ${users.id})` })
      .from(users)
      .innerJoin(userRoles, eq(userRoles.userId, users.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(roles.code, "parent")),
    db.select({ value: sql<number>`count(*)` }).from(children),
    db
      .select({ value: sql<number>`count(distinct ${children.id})` })
      .from(children)
      .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
      .innerJoin(users, eq(users.id, parentProfiles.userId))
      .where(and(eq(children.status, "active"), eq(users.status, "active"))),
    db.select({ value: sql<number>`count(*)` }).from(users).where(eq(users.status, "suspended")),
    db.select({ value: sql<number>`count(*)` }).from(lessons),
    db.select({ value: sql<number>`count(*)` }).from(lessons).where(eq(lessons.isPublished, true)),
    db.select({ value: sql<number>`count(*)` }).from(lessons).where(eq(lessons.status, "draft")),
    db.select({ value: sql<number>`count(*)` }).from(quizzes),
    db.select({ value: sql<number>`count(*)` }).from(aiGenerationJobs),
    db
      .select({
        id: auditLogs.id,
        actorType: auditLogs.actorType,
        actorId: auditLogs.actorId,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        details: auditLogs.details,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(12),
  ]);

  return {
    counts,
    stats: {
      parentAccounts: toNumber(parentRow[0]?.value),
      studentProfiles: toNumber(studentRow[0]?.value),
      activeStudents: toNumber(activeStudentRow[0]?.value),
      suspendedAccounts: toNumber(suspendedRow[0]?.value),
      totalLessons: toNumber(lessonRow[0]?.value),
      publishedLessons: toNumber(publishedLessonRow[0]?.value),
      draftLessons: toNumber(draftLessonRow[0]?.value),
      totalQuizzes: toNumber(quizRow[0]?.value),
      aiGenerationJobs: toNumber(jobRow[0]?.value),
    },
    recentActivity: auditRows.map((row) => ({
      id: row.id,
      actorType: row.actorType,
      actorId: row.actorId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      createdAt: row.createdAt,
      summary: summaryForAudit(row),
    })),
  };
}

/** 14-day activity trend derived exclusively from created_at / progress rows. */
export async function getDeveloperAnalytics(): Promise<DeveloperAnalytics> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 13);

  const dayKeys: string[] = [];
  for (let index = 0; index < 14; index += 1) {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    dayKeys.push(dateKey(day));
  }

  // Qualify the column in both SELECT and GROUP BY. TiDB's ONLY_FULL_GROUP_BY
  // rejects an unqualified date_format() in SELECT when GROUP BY uses a
  // qualified expression across joins.
  const parentDay = sql<string>`date_format(${sql.raw("users.created_at")}, '%Y-%m-%d')`;
  const childDay = sql<string>`date_format(${sql.raw("children.created_at")}, '%Y-%m-%d')`;
  const lessonDay = sql<string>`date_format(${sql.raw("lessons.created_at")}, '%Y-%m-%d')`;
  const jobDay = sql<string>`date_format(${sql.raw("ai_generation_jobs.created_at")}, '%Y-%m-%d')`;

  const [parentRows, childRows, lessonRows, jobRows, completedRow, attemptsRow, subjectRows] =
    await Promise.all([
      db
        .select({ day: parentDay, value: sql<number>`count(distinct ${users.id})` })
        .from(users)
        .innerJoin(userRoles, eq(userRoles.userId, users.id))
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(and(gte(users.createdAt, start), eq(roles.code, "parent")))
        .groupBy(parentDay),
      db
        .select({ day: childDay, value: sql<number>`count(*)` })
        .from(children)
        .where(gte(children.createdAt, start))
        .groupBy(childDay),
      db
        .select({ day: lessonDay, value: sql<number>`count(*)` })
        .from(lessons)
        .where(gte(lessons.createdAt, start))
        .groupBy(lessonDay),
      db
        .select({ day: jobDay, value: sql<number>`count(*)` })
        .from(aiGenerationJobs)
        .where(gte(aiGenerationJobs.createdAt, start))
        .groupBy(jobDay),
      db
        .select({ value: sql<number>`count(*)` })
        .from(lessonProgress)
        .where(and(eq(lessonProgress.status, "completed"), gte(lessonProgress.completedAt, start))),
      db
        .select({ value: sql<number>`count(*)` })
        .from(quizAttempts)
        .where(gte(quizAttempts.createdAt, start)),
      db
        .select({
          id: subjects.id,
          name: subjects.name,
          lessons: sql<number>`count(distinct ${lessons.id})`,
          completedLessons: sql<number>`count(distinct case when ${lessonProgress.status} = 'completed' then ${lessonProgress.id} end)`,
        })
        .from(subjects)
        .leftJoin(lessons, eq(lessons.subjectId, subjects.id))
        .leftJoin(lessonProgress, eq(lessonProgress.lessonId, lessons.id))
        .groupBy(subjects.id, subjects.name)
        .orderBy(desc(sql`count(distinct ${lessons.id})`), asc(subjects.name))
        .limit(8),
    ]);

  const parentMap = new Map(parentRows.map((row) => [row.day, toNumber(row.value)]));
  const childMap = new Map(childRows.map((row) => [row.day, toNumber(row.value)]));
  const lessonMap = new Map(lessonRows.map((row) => [row.day, toNumber(row.value)]));
  const jobMap = new Map(jobRows.map((row) => [row.day, toNumber(row.value)]));

  const sum = (values: Map<string, number>): number =>
    [...values.values()].reduce((total, value) => total + value, 0);

  return {
    totals: {
      parents: sum(parentMap),
      children: sum(childMap),
      lessons: sum(lessonMap),
      aiJobs: sum(jobMap),
      completedLessons: toNumber(completedRow[0]?.value),
      quizAttempts: toNumber(attemptsRow[0]?.value),
    },
    byDay: dayKeys.map((date) => ({
      date,
      label: dateLabel(date),
      parents: parentMap.get(date) ?? 0,
      children: childMap.get(date) ?? 0,
      lessons: lessonMap.get(date) ?? 0,
      aiJobs: jobMap.get(date) ?? 0,
    })),
    topSubjects: subjectRows.map((row) => ({
      id: row.id,
      name: row.name,
      lessons: toNumber(row.lessons),
      completedLessons: toNumber(row.completedLessons),
    })),
  };
}

/** Parent accounts with roles, linked children and deletion requests. */
export async function listDeveloperUsers(input: AdminListInput): Promise<ListResult<UserDto>> {
  const conditions: SQL[] = [];
  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${users.email}) like ${term}`,
        sql`lower(coalesce(${users.fullName}, '')) like ${term}`,
      )!,
    );
  }
  if (input.filter) {
    conditions.push(eq(users.status, input.filter));
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(users)
    .where(where);
  const pagination = buildPagination(toNumber(countRow?.value), input);
  const offset = (pagination.page - 1) * pagination.pageSize;

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(pagination.pageSize)
    .offset(offset);

  if (rows.length === 0) {
    return { items: [], pagination };
  }

  const ids = rows.map((row) => row.id);
  const [roleRows, childRows, deletionRows] = await Promise.all([
    db
      .select({ userId: userRoles.userId, code: roles.code })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(inArray(userRoles.userId, ids)),
    db
      .select({
        parentUserId: parentProfiles.userId,
        id: children.id,
        firstName: children.firstName,
        lastName: children.lastName,
        username: childCredentials.username,
        status: children.status,
        ageGroupCode: children.ageGroupCode,
        schoolClass: children.schoolClass,
      })
      .from(children)
      .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
      .leftJoin(childCredentials, eq(childCredentials.childId, children.id))
      .where(inArray(parentProfiles.userId, ids)),
    db
      .select({
        id: dataDeletionRequests.id,
        userId: dataDeletionRequests.userId,
        status: dataDeletionRequests.status,
        reason: dataDeletionRequests.reason,
        requestedAt: dataDeletionRequests.requestedAt,
        processedAt: dataDeletionRequests.processedAt,
      })
      .from(dataDeletionRequests)
      .where(inArray(dataDeletionRequests.userId, ids)),
  ]);

  const rolesByUser = new Map<string, string[]>();
  for (const row of roleRows) {
    const list = rolesByUser.get(row.userId) ?? [];
    list.push(row.code);
    rolesByUser.set(row.userId, list);
  }
  const childrenByUser = new Map<string, LinkedChildDto[]>();
  for (const row of childRows) {
    const list = childrenByUser.get(row.parentUserId) ?? [];
    list.push({
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      username: row.username ?? null,
      status: row.status,
      ageGroupCode: row.ageGroupCode,
      schoolClass: row.schoolClass,
    });
    childrenByUser.set(row.parentUserId, list);
  }
  const deletionsByUser = new Map<string, DeletionRequestDto[]>();
  for (const row of deletionRows) {
    const list = deletionsByUser.get(row.userId) ?? [];
    list.push({
      id: row.id,
      status: row.status,
      reason: row.reason,
      requestedAt: row.requestedAt,
      processedAt: row.processedAt,
    });
    deletionsByUser.set(row.userId, list);
  }

  return {
    items: rows.map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      status: row.status,
      emailVerified: row.emailVerifiedAt !== null,
      createdAt: row.createdAt,
      lastLoginAt: row.lastLoginAt,
      roles: [...new Set(rolesByUser.get(row.id) ?? [])],
      children: childrenByUser.get(row.id) ?? [],
      deletionRequests: deletionsByUser.get(row.id) ?? [],
    })),
    pagination,
  };
}

export async function getDeveloperUser(id: string): Promise<UserDetailDto> {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!row) notFound("User");

  const [[profile], roleRows, childRows, deletionRows, directPermissions, rolePermissionsRows] =
    await Promise.all([
      db
        .select({ id: parentProfiles.id })
        .from(parentProfiles)
        .where(eq(parentProfiles.userId, id))
        .limit(1),
      db
        .select({ code: roles.code })
        .from(roles)
        .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, id)),
      db
        .select({
          id: children.id,
          firstName: children.firstName,
          lastName: children.lastName,
          username: childCredentials.username,
          status: children.status,
          ageGroupCode: children.ageGroupCode,
          schoolClass: children.schoolClass,
        })
        .from(children)
        .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
        .leftJoin(childCredentials, eq(childCredentials.childId, children.id))
        .where(eq(parentProfiles.userId, id)),
      db
        .select({
          id: dataDeletionRequests.id,
          status: dataDeletionRequests.status,
          reason: dataDeletionRequests.reason,
          requestedAt: dataDeletionRequests.requestedAt,
          processedAt: dataDeletionRequests.processedAt,
        })
        .from(dataDeletionRequests)
        .where(eq(dataDeletionRequests.userId, id)),
      db
        .select({ code: rolePermissions.permissionCode })
        .from(rolePermissions)
        .innerJoin(userRoles, eq(userRoles.roleId, rolePermissions.roleId))
        .where(eq(userRoles.userId, id)),
      db
        .select({ code: adminPermissions.permissionCode })
        .from(adminPermissions)
        .where(eq(adminPermissions.adminUserId, id)),
    ]);

  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    status: row.status,
    emailVerified: row.emailVerifiedAt !== null,
    createdAt: row.createdAt,
    lastLoginAt: row.lastLoginAt,
    roles: [...new Set(roleRows.map((entry) => entry.code))],
    children: childRows.map((child) => ({
      id: child.id,
      firstName: child.firstName,
      lastName: child.lastName,
      username: child.username ?? null,
      status: child.status,
      ageGroupCode: child.ageGroupCode,
      schoolClass: child.schoolClass,
    })),
    deletionRequests: deletionRows.map((request) => ({
      id: request.id,
      status: request.status,
      reason: request.reason,
      requestedAt: request.requestedAt,
      processedAt: request.processedAt,
    })),
    parentProfileId: profile?.id ?? null,
    permissions: [...new Set([...rolePermissionsRows, ...directPermissions].map((entry) => entry.code))],
  };
}

export async function setDeveloperUserStatus(
  id: string,
  status: string,
  context: DeveloperContext,
  reason?: string,
): Promise<UserDetailDto> {
  if (!USER_STATUSES.has(status)) {
    invalid("Unsupported user status.");
  }
  const [current] = await db
    .select({ id: users.id, status: users.status })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!current) notFound("User");

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        status,
        updatedAt: new Date(),
        tokenVersion: sql`${users.tokenVersion} + 1`,
      })
      .where(eq(users.id, id));
    await tx.delete(sessions).where(eq(sessions.userId, id));

    if (status !== "active") {
      const ownedChildren = await tx
        .select({ childId: children.id })
        .from(children)
        .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
        .where(eq(parentProfiles.userId, id));
      if (ownedChildren.length > 0) {
        await tx
          .delete(childSessions)
          .where(inArray(childSessions.childId, ownedChildren.map((child) => child.childId)));
      }
    }
  });

  await recordAdminAudit(context, "developer.user.status", "user", id, {
    previousStatus: current.status,
    status,
    ...(reason ? { reason } : {}),
  });
  return getDeveloperUser(id);
}

const MANAGED_ROLE_CODES = new Set(["super_admin", "admin", "teacher", "parent", "child"]);

export type ManagedUserCreateResult = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  roles: string[];
  emailDelivered?: boolean;
  setupLinkSent?: boolean;
};

export async function createDeveloperManagedUser(
  input: {
    fullName: string;
    email: string;
    roleCodes: string[];
    classIds?: string[];
    password?: string;
  },
  context: DeveloperContext,
): Promise<ManagedUserCreateResult> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const roleCodes = [...new Set(input.roleCodes.map((r) => r.trim()))].sort();
  const classIds = [...new Set((input.classIds ?? []).map((id) => id.trim()).filter(Boolean))];

  if (!email || !fullName) invalid("Email and full name are required.");
  if (roleCodes.length === 0) invalid("Select at least one role.");
  for (const code of roleCodes) {
    if (!MANAGED_ROLE_CODES.has(code)) invalid(`Unsupported role: ${code}.`);
  }
  // Keep account types unambiguous in this UI.
  if (roleCodes.includes("super_admin") && roleCodes.length > 1) {
    invalid("Super admin accounts cannot be combined with other roles.");
  }
  if (roleCodes.includes("child")) {
    invalid("Child accounts are created through student/child flows, not this form.");
  }
  if (roleCodes.includes("teacher") && classIds.length === 0) {
    invalid("Select at least one class for a teacher account.");
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    throw new AuthError("email_taken", "An account with this email already exists.");
  }

  const selectedRoles = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, roleCodes));
  if (selectedRoles.length !== roleCodes.length) {
    invalid("One or more selected roles do not exist. Run seed and try again.");
  }

  let selectedClasses: Array<{ id: string; name: string; code: string }> = [];
  if (classIds.length > 0) {
    selectedClasses = await db
      .select({ id: classes.id, name: classes.name, code: classes.code })
      .from(classes)
      .where(inArray(classes.id, classIds));
    if (selectedClasses.length !== classIds.length) {
      invalid("One or more selected classes do not exist.");
    }
  }

  const isSuperAdminOnly = roleCodes.length === 1 && roleCodes[0] === "super_admin";
  const now = new Date();

  if (isSuperAdminOnly) {
    // Same secure flow as CLI bootstrap: no password stored as usable login yet,
    // one-time setup email is sent for password + MFA enrollment.
    const passwordHash = await hashPassword(generateToken(32));
    const superRole = selectedRoles.find((r) => r.code === "super_admin");
    if (!superRole) invalid("Super admin role is missing.");

    const created = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(users)
        .values({ email, passwordHash, fullName, status: "pending" })
        .$returningId();
      await tx.insert(userRoles).values({ userId: inserted.id, roleId: superRole.id });
      const token = generateToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await tx
        .update(adminSetupTokens)
        .set({ usedAt: now })
        .where(and(eq(adminSetupTokens.userId, inserted.id), isNull(adminSetupTokens.usedAt)));
      await tx.insert(adminSetupTokens).values({
        userId: inserted.id,
        email,
        tokenHash: hashToken(token),
        expiresAt,
      });
      return { id: inserted.id, token };
    });

    const emailResult = await sendAdminSetupEmail(email, fullName, created.token);
    await recordAdminAudit(context, "developer.user.create", "user", created.id, {
      email,
      fullName,
      roles: roleCodes,
      setupLinkSent: emailResult.delivered,
      status: "pending",
    });

    return {
      id: created.id,
      email,
      fullName,
      status: "pending",
      roles: roleCodes,
      emailDelivered: emailResult.delivered,
      setupLinkSent: true,
    };
  }

  const password = input.password ?? "";
  if (password.length < 12) invalid("Password is required for this account type.");
  if (await isCompromisedPassword(password)) {
    throw new AuthError("compromised_password", "This password appears in known data breaches. Choose a different password.");
  }
  const passwordHash = await hashPassword(password);

  const created = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName,
        status: "active",
        emailVerifiedAt: now,
      })
      .$returningId();

    await tx.insert(userRoles).values(selectedRoles.map((role) => ({ userId: inserted.id, roleId: role.id })));

    if (roleCodes.includes("parent")) {
      await tx.insert(parentProfiles).values({
        userId: inserted.id,
        fullName,
        relationshipCode: "parent",
      });
    }

    if (roleCodes.includes("teacher") && selectedClasses.length > 0) {
      await tx.insert(teacherClassLinks).values(
        selectedClasses.map((schoolClass) => ({ userId: inserted.id, classId: schoolClass.id })),
      );
    }

    return { id: inserted.id };
  });

  await recordAdminAudit(context, "developer.user.create", "user", created.id, {
    email,
    fullName,
    roles: roleCodes,
    classIds,
    status: "active",
  });

  return {
    id: created.id,
    email,
    fullName,
    status: "active",
    roles: roleCodes,
  };
}

export async function setDeveloperUserRoles(
  id: string,
  roleCodes: string[],
  context: DeveloperContext,
): Promise<UserDetailDto> {
  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!target) notFound("User");

  const requested = [...new Set(roleCodes)].sort();
  const currentRows = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, id));
  const current = currentRows.map((row) => row.code).sort();

  const selectedRows = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, requested));
  if (selectedRows.length !== requested.length) {
    invalid("One or more selected roles no longer exist.");
  }

  // An administrator must not be able to remove their own super administrator role.
  if (
    id === context.user.id &&
    current.includes("super_admin") &&
    !requested.includes("super_admin")
  ) {
    invalid("You cannot remove your own super administrator role.");
  }

  const rolesChanged =
    current.length !== requested.length ||
    current.some((currentRole, index) => currentRole !== requested[index]);
  if (rolesChanged) {
    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, id));
      if (selectedRows.length > 0) {
        await tx.insert(userRoles).values(
          selectedRows.map((role) => ({ userId: id, roleId: role.id })),
        );
      }
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx
        .update(users)
        .set({
          updatedAt: new Date(),
          tokenVersion: sql`${users.tokenVersion} + 1`,
        })
        .where(eq(users.id, id));

      if (current.includes("parent") && !requested.includes("parent")) {
        const ownedChildren = await tx
          .select({ childId: children.id })
          .from(children)
          .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
          .where(eq(parentProfiles.userId, id));
        if (ownedChildren.length > 0) {
          await tx
            .delete(childSessions)
            .where(inArray(childSessions.childId, ownedChildren.map((child) => child.childId)));
        }
      }
    });
  }

  await recordAdminAudit(context, "developer.user.roles", "user", id, {
    previousRoles: current,
    roles: requested,
  });
  return getDeveloperUser(id);
}

export async function processDeletionRequest(
  requestId: string,
  decision: "approved" | "rejected",
  context: DeveloperContext,
  note?: string,
): Promise<DeletionDecisionResult> {
  const [request] = await db
    .select({
      id: dataDeletionRequests.id,
      userId: dataDeletionRequests.userId,
      status: dataDeletionRequests.status,
      requestedBy: dataDeletionRequests.requestedBy,
      childId: dataDeletionRequests.childId,
      deletionType: dataDeletionRequests.deletionType,
    })
    .from(dataDeletionRequests)
    .where(eq(dataDeletionRequests.id, requestId))
    .limit(1);
  if (!request) notFound("Deletion request");
  if (request.status !== "pending") {
    invalid("This deletion request has already been processed.");
  }

  if (decision === "approved") {
    const now = new Date();
    // Mark the request before deleting the child/user: both FKs cascade from
    // data_deletion_requests, so a post-delete update would affect zero rows.
    await db
      .update(dataDeletionRequests)
      .set({ status: "completed", processedAt: now })
      .where(eq(dataDeletionRequests.id, requestId));
    if (request.deletionType === "child") {
      if (!request.childId) invalid("This deletion request is missing its child profile.");
      const [owned] = await db
        .select({ id: children.id })
        .from(children)
        .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
        .where(and(eq(children.id, request.childId), eq(parentProfiles.userId, request.userId)))
        .limit(1);
      if (!owned) invalid("The child profile does not belong to the requesting parent.");

      await db.delete(childSessions).where(eq(childSessions.childId, request.childId));
      await db.delete(children).where(eq(children.id, request.childId));
      await db.insert(deletionCompletions).values({
        userId: request.userId,
        childId: request.childId,
        action: "child_deleted",
        details: { requestId, decision },
        createdAt: now,
      });
    } else {
      await requireUser(request.userId);
      await db.delete(sessions).where(eq(sessions.userId, request.userId));
      await db.delete(users).where(eq(users.id, request.userId));
      await db.insert(deletionCompletions).values({
        userId: request.userId,
        childId: null,
        action: "account_deleted",
        details: { requestId, decision },
        createdAt: now,
      });
    }
  } else {
    await db
      .update(dataDeletionRequests)
      .set({ status: "rejected", processedAt: new Date() })
      .where(eq(dataDeletionRequests.id, requestId));
  }

  await recordAdminAudit(context, `developer.deletion.${decision}`, "deletion_request", requestId, {
    userId: request.userId,
    requestedBy: request.requestedBy,
    decision,
    ...(note ? { note } : {}),
  });

  return {
    ok: true,
    requestId,
    userId: request.userId,
    decision,
    status: decision === "approved" ? "deleted" : "rejected",
  };
}

/** Student profiles with optional username, parent and age-group filters. */
export async function listDeveloperStudents(input: AdminListInput): Promise<ListResult<StudentDto>> {
  const conditions: SQL[] = [];
  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${children.firstName}) like ${term}`,
        sql`lower(coalesce(${children.lastName}, '')) like ${term}`,
        sql`lower(${children.schoolClass}) like ${term}`,
        sql`lower(coalesce(${childCredentials.username}, '')) like ${term}`,
      )!,
    );
  }
  if (input.filter) {
    conditions.push(eq(children.ageGroupCode, input.filter));
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(children)
    .leftJoin(childCredentials, eq(childCredentials.childId, children.id))
    .where(where);
  const pagination = buildPagination(toNumber(countRow?.value), input);

  const rows = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      lastName: children.lastName,
      username: childCredentials.username,
      dateOfBirth: children.dateOfBirth,
      ageYears: children.ageYears,
      ageGroupCode: children.ageGroupCode,
      gender: children.gender,
      schoolClass: children.schoolClass,
      status: children.status,
      avatarId: children.avatarId,
      parentId: children.parentId,
      parentName: users.fullName,
      parentEmail: users.email,
      createdAt: children.createdAt,
    })
    .from(children)
    .leftJoin(childCredentials, eq(childCredentials.childId, children.id))
    .leftJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .leftJoin(users, eq(users.id, parentProfiles.userId))
    .where(where)
    .orderBy(desc(children.createdAt), desc(children.id))
    .limit(pagination.pageSize)
    .offset((pagination.page - 1) * pagination.pageSize);

  return {
    items: rows.map((row) => ({
      ...row,
      fullName: [row.firstName, row.lastName].filter(Boolean).join(" "),
    })),
    pagination,
  };
}

export async function getDeveloperStudent(id: string): Promise<StudentDetailDto> {
  const [row] = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      lastName: children.lastName,
      username: childCredentials.username,
      dateOfBirth: children.dateOfBirth,
      ageYears: children.ageYears,
      ageGroupCode: children.ageGroupCode,
      gender: children.gender,
      schoolClass: children.schoolClass,
      status: children.status,
      avatarId: children.avatarId,
      parentId: children.parentId,
      parentName: users.fullName,
      parentEmail: users.email,
      createdAt: children.createdAt,
    })
    .from(children)
    .leftJoin(childCredentials, eq(childCredentials.childId, children.id))
    .leftJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .leftJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(children.id, id))
    .limit(1);
  if (!row) notFound("Student");

  const [progressRows, achievementRows, [level]] = await Promise.all([
    db
      .select({
        lessonId: lessonProgress.lessonId,
        lessonTitle: lessons.title,
        status: lessonProgress.status,
        progressPercent: lessonProgress.progressPercent,
        startedAt: lessonProgress.startedAt,
        completedAt: lessonProgress.completedAt,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(eq(lessonProgress.childId, id))
      .orderBy(desc(lessonProgress.updatedAt))
      .limit(100),
    db
      .select({
        id: studentAchievements.id,
        code: achievements.code,
        title: achievements.title,
        unlockedAt: studentAchievements.unlockedAt,
      })
      .from(studentAchievements)
      .innerJoin(achievements, eq(achievements.id, studentAchievements.achievementId))
      .where(eq(studentAchievements.childId, id))
      .orderBy(desc(studentAchievements.unlockedAt))
      .limit(100),
    db
      .select({
        level: studentLevels.level,
        xpTotal: studentLevels.xpTotal,
        xpToNext: studentLevels.xpToNext,
        stars: studentLevels.stars,
      })
      .from(studentLevels)
      .where(eq(studentLevels.childId, id))
      .limit(1),
  ]);

  return {
    ...row,
    fullName: [row.firstName, row.lastName].filter(Boolean).join(" "),
    progress: progressRows,
    achievements: achievementRows,
    level: level?.level ?? 1,
    xpTotal: level?.xpTotal ?? 0,
    xpToNext: level?.xpToNext ?? 100,
    stars: level?.stars ?? 0,
  };
}

export async function setDeveloperStudentStatus(
  id: string,
  status: string,
  context: DeveloperContext,
): Promise<StudentDetailDto> {
  if (status !== "active" && status !== "paused") {
    invalid("Student status must be active or paused.");
  }
  const [current] = await db
    .select({ id: children.id, status: children.status })
    .from(children)
    .where(eq(children.id, id))
    .limit(1);
  if (!current) notFound("Student");

  await db
    .update(children)
    .set({ status, updatedAt: new Date() })
    .where(eq(children.id, id));
  if (status === "paused") {
    await db.delete(childSessions).where(eq(childSessions.childId, id));
  }

  await recordAdminAudit(context, "developer.student.status", "student", id, {
    previousStatus: current.status,
    status,
  });
  return getDeveloperStudent(id);
}

export async function setLessonWorkflow(
  id: string,
  action: "draft" | "submit" | "approve" | "publish" | "archive",
  context: DeveloperContext,
  note?: string,
  notifyFamilies = false,
): Promise<LessonWorkflowDto> {
  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      subjectId: lessons.subjectId,
      subjectIsActive: subjects.isActive,
      minAge: lessons.minAge,
      maxAge: lessons.maxAge,
      subjectMinAge: subjects.minAge,
      subjectMaxAge: subjects.maxAge,
      status: lessons.status,
      isPublished: lessons.isPublished,
      submittedAt: lessons.submittedAt,
      reviewedAt: lessons.reviewedAt,
      reviewedBy: lessons.reviewedBy,
      archivedAt: lessons.archivedAt,
    })
    .from(lessons)
    .leftJoin(subjects, eq(subjects.id, lessons.subjectId))
    .where(eq(lessons.id, id))
    .limit(1);
  if (!lesson) notFound("Lesson");

  if (!context.user.roles.includes("super_admin")) {
    throw new AuthError("unauthorized", "Only verified super administrators may change lesson state.");
  }

  const allowedTransitions: Record<string, readonly string[]> = {
    draft: ["submit", "archive"],
    in_review: ["approve", "draft"],
    approved: ["publish", "draft"],
    published: ["archive"],
    archived: ["draft"],
  };
  if (!allowedTransitions[lesson.status]?.includes(action)) {
    throw new AuthError(
      "invalid_input",
      `Cannot move a ${lesson.status.replaceAll("_", " ")} lesson to ${action.replaceAll("_", " ")}. Follow the review workflow.`,
    );
  }

  const now = new Date();
  const values: Partial<typeof lessons.$inferInsert> = {
    updatedAt: now,
    submittedAt: lesson.submittedAt,
    reviewedAt: lesson.reviewedAt,
    reviewedBy: lesson.reviewedBy,
    archivedAt: null,
  };

  switch (action) {
    case "draft":
      values.status = "draft";
      values.isPublished = false;
      values.submittedAt = null;
      values.reviewedAt = null;
      values.reviewedBy = null;
      break;
    case "submit":
      values.status = "in_review";
      values.isPublished = false;
      values.submittedAt = now;
      values.reviewedAt = null;
      values.reviewedBy = null;
      break;
    case "approve":
      values.status = "approved";
      values.isPublished = false;
      values.reviewedAt = now;
      values.reviewedBy = context.user.id;
      break;
    case "publish":
      values.status = "published";
      values.isPublished = true;
      values.reviewedAt = lesson.reviewedAt ?? now;
      values.reviewedBy = lesson.reviewedBy ?? context.user.id;
      break;
    case "archive":
      values.status = "archived";
      values.isPublished = false;
      values.archivedAt = now;
      break;
  }

  await db.update(lessons).set(values).where(eq(lessons.id, id));

  let notification: ContentNotificationSummary | null = null;
  if (action === "publish" && lesson.subjectIsActive) {
    try {
      const recipients = await getLessonAudienceRecipients(id);
      notification = await notifyPublishedContent({
        kind: "lesson",
        contentTitle: lesson.title,
        recipients,
        childUrl: publishedContentChildUrl("lesson", id),
        subjectId: lesson.subjectId,
        contentId: id,
        minAge: Math.max(lesson.minAge, lesson.subjectMinAge ?? 5),
        maxAge: Math.min(lesson.maxAge, lesson.subjectMaxAge ?? 15),
        notifyParents: notifyFamilies,
        eventKey: publishEventKey("lesson", id, now.getTime()),
      });
    } catch (error) {
      console.error("[content-notifications] lesson publish dispatch failed", error);
    }
  }

  await recordAdminAudit(context, "developer.lesson.workflow", "lesson", id, {
    action,
    previousStatus: lesson.status,
    status: values.status,
    isPublished: values.isPublished,
    ...(note ? { note } : {}),
    ...(notification ? { notification } : {}),
  });

  return {
    id,
    status: values.status ?? lesson.status,
    isPublished: values.isPublished ?? lesson.isPublished,
    submittedAt: values.submittedAt ?? null,
    reviewedAt: values.reviewedAt ?? null,
    reviewedBy: values.reviewedBy ?? null,
    archivedAt: values.archivedAt ?? null,
    ...(notification ? { notification } : {}),
  };
}

function resourceTypeForMime(mimeType: string): string {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType === "video/mp4") return "video";
  if (mimeType.startsWith("text/")) return "text";
  return "file";
}

async function syncLessonSectionResources(
  sectionId: string,
  resourceUrls: string[] | undefined,
  content: string | undefined,
  replaceExisting = false,
): Promise<void> {
  if (replaceExisting) {
    await db.delete(lessonResources).where(eq(lessonResources.lessonSectionId, sectionId));
  }

  const candidates = new Set<string>(resourceUrls ?? []);
  if (content) {
    for (const match of content.matchAll(/\/api\/developer\/resources\/([^/?#\s)\]]+)/g)) {
      candidates.add(match[0]);
    }
  }
  if (candidates.size === 0) return;

  const ids: string[] = [];
  for (const url of candidates) {
    const match = /^\/api\/developer\/resources\/([^/?#]+)$/.exec(url);
    if (match) ids.push(match[1]);
  }
  if (ids.length === 0) return;

  const assets = await db
    .select({ id: resourceAssets.id, fileName: resourceAssets.fileName, mimeType: resourceAssets.mimeType })
    .from(resourceAssets)
    .where(inArray(resourceAssets.id, [...new Set(ids)]));

  if (assets.length === 0) return;
  if (!replaceExisting) {
    await db.delete(lessonResources).where(eq(lessonResources.lessonSectionId, sectionId));
  }
  await db.insert(lessonResources).values(
    assets.map((asset) => ({
      lessonSectionId: sectionId,
      type: resourceTypeForMime(asset.mimeType),
      url: `/api/developer/resources/${asset.id}`,
      title: asset.fileName,
    })),
  );
}

/** Replaces a section's resources with explicit developer-authored rows. */
async function syncLessonSectionResourceRows(
  sectionId: string,
  resources: Array<{ type: string; url: string; title?: string }> | undefined,
): Promise<void> {
  await db.delete(lessonResources).where(eq(lessonResources.lessonSectionId, sectionId));
  if (!resources?.length) return;
  await db.insert(lessonResources).values(
    resources.slice(0, 20).map((resource) => ({
      lessonSectionId: sectionId,
      type: resource.type,
      url: resource.url,
      title: resource.title?.trim() || null,
    })),
  );
}

/** Exercises are stored per lesson and linked back to their section. */
export async function syncLessonSectionExercises(
  sectionId: string,
  lessonId: string,
  exercises: Array<{ prompt: string; expectedAnswer?: string; options?: string[]; exerciseType?: string }> | undefined,
): Promise<void> {
  await db.delete(lessonExercises).where(eq(lessonExercises.sectionId, sectionId));
  if (!exercises?.length) return;
  await db.insert(lessonExercises).values(
    exercises.map((exercise, index) => ({
      lessonId,
      sectionId,
      position: index + 1,
      prompt: exercise.prompt,
      expectedAnswer: exercise.expectedAnswer ?? null,
      options: exercise.options && exercise.options.length ? exercise.options : null,
      exerciseType: exercise.exerciseType ?? "single",
    })),
  );
}

function parseExamples(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

async function getLessonSectionDto(sectionId: string): Promise<LessonSectionDto> {
  const [section] = await db
    .select({
      id: lessonSections.id,
      lessonId: lessonSections.lessonId,
      position: lessonSections.position,
      title: lessonSections.title,
      content: lessonSections.content,
      examples: lessonSections.examples,
      createdAt: lessonSections.createdAt,
    })
    .from(lessonSections)
    .where(eq(lessonSections.id, sectionId))
    .limit(1);
  if (!section) notFound("Lesson section");

  const [resources, exercises] = await Promise.all([
    db
      .select({
        id: lessonResources.id,
        type: lessonResources.type,
        url: lessonResources.url,
        title: lessonResources.title,
      })
      .from(lessonResources)
      .where(eq(lessonResources.lessonSectionId, sectionId))
      .orderBy(asc(lessonResources.createdAt), asc(lessonResources.id)),
    db
      .select({
        id: lessonExercises.id,
        position: lessonExercises.position,
        prompt: lessonExercises.prompt,
        expectedAnswer: lessonExercises.expectedAnswer,
        options: lessonExercises.options,
        exerciseType: lessonExercises.exerciseType,
      })
      .from(lessonExercises)
      .where(eq(lessonExercises.sectionId, sectionId))
      .orderBy(asc(lessonExercises.position), asc(lessonExercises.id)),
  ]);

  return {
    ...section,
    examples: parseExamples(section.examples),
    resources,
    exercises: exercises.map((exercise) => ({
      ...exercise,
      options: Array.isArray(exercise.options)
        ? exercise.options.filter((item): item is string => typeof item === "string")
        : [],
      exerciseType: exercise.exerciseType === "multi" || exercise.exerciseType === "order" ? exercise.exerciseType : "single",
    })),
  };
}

export async function listLessonSections(lessonId: string): Promise<LessonSectionDto[]> {
  await requireLesson(lessonId);
  const rows = await db
    .select({ id: lessonSections.id })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.position), asc(lessonSections.id));
  return Promise.all(rows.map((row) => getLessonSectionDto(row.id)));
}

/** Assigns gap-free 1..n positions, keeping the current visual order. */
async function resequenceLessonSections(lessonId: string): Promise<void> {
  const rows = await db
    .select({ id: lessonSections.id, position: lessonSections.position })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.position), asc(lessonSections.id));
  await db.transaction(async (tx) => {
    for (const [index, row] of rows.entries()) {
      const position = index + 1;
      if (row.position !== position) {
        await tx.update(lessonSections).set({ position }).where(eq(lessonSections.id, row.id));
      }
    }
  });
}

export async function createLessonSection(
  lessonId: string,
  input: LessonSectionInput,
  context: DeveloperContext,
): Promise<LessonSectionDto> {
  await requireLesson(lessonId);

  let position = Math.max(1, input.position);
  const [collision] = await db
    .select({ id: lessonSections.id })
    .from(lessonSections)
    .where(and(eq(lessonSections.lessonId, lessonId), eq(lessonSections.position, position)))
    .limit(1);
  if (collision) {
    const [highest] = await db
      .select({ position: sql<number>`max(${lessonSections.position})` })
      .from(lessonSections)
      .where(eq(lessonSections.lessonId, lessonId));
    position = Math.max(1, Number(highest?.position ?? 0) + 1);
  }

  const [inserted] = await db
    .insert(lessonSections)
    .values({
      lessonId,
      position,
      title: input.title,
      content: input.content ?? null,
      examples: input.examples?.length ? JSON.stringify(input.examples) : null,
    })
    .$returningId();
  const sectionId = inserted.id;
  if (input.resources !== undefined) {
    await syncLessonSectionResourceRows(sectionId, input.resources);
  } else {
    await syncLessonSectionResources(sectionId, input.resourceUrls, input.content);
  }
  await syncLessonSectionExercises(sectionId, lessonId, input.exercises);
  await recordAdminAudit(context, "developer.lesson.section.create", "lesson_section", sectionId, {
    lessonId,
    title: input.title,
    position,
  });
  return getLessonSectionDto(sectionId);
}

export async function updateLessonSection(
  sectionId: string,
  input: LessonSectionInput,
  context: DeveloperContext,
): Promise<LessonSectionDto> {
  const [existing] = await db
    .select({ id: lessonSections.id, lessonId: lessonSections.lessonId, position: lessonSections.position })
    .from(lessonSections)
    .where(eq(lessonSections.id, sectionId))
    .limit(1);
  if (!existing) notFound("Lesson section");

  const position = Math.max(1, input.position);
  await db.transaction(async (tx) => {
    if (position !== existing.position) {
      const [occupant] = await tx
        .select({ id: lessonSections.id })
        .from(lessonSections)
        .where(and(
          eq(lessonSections.lessonId, existing.lessonId),
          eq(lessonSections.position, position),
        ))
        .limit(1);
      if (occupant && occupant.id !== sectionId) {
        await tx
          .update(lessonSections)
          .set({ position: existing.position })
          .where(eq(lessonSections.id, occupant.id));
      }
    }
    await tx
      .update(lessonSections)
      .set({
        position,
        title: input.title,
        content: input.content ?? null,
        examples: input.examples?.length ? JSON.stringify(input.examples) : null,
      })
      .where(eq(lessonSections.id, sectionId));
  });

  if (input.resources !== undefined) {
    await syncLessonSectionResourceRows(sectionId, input.resources);
  } else {
    await syncLessonSectionResources(sectionId, input.resourceUrls, input.content, true);
  }
  await syncLessonSectionExercises(sectionId, existing.lessonId, input.exercises);
  await resequenceLessonSections(existing.lessonId);
  await recordAdminAudit(context, "developer.lesson.section.update", "lesson_section", sectionId, {
    lessonId: existing.lessonId,
    title: input.title,
    position,
  });
  return getLessonSectionDto(sectionId);
}

export async function deleteLessonSection(
  sectionId: string,
  context: DeveloperContext,
): Promise<{ ok: true }> {
  const [existing] = await db
    .select({ id: lessonSections.id, lessonId: lessonSections.lessonId })
    .from(lessonSections)
    .where(eq(lessonSections.id, sectionId))
    .limit(1);
  if (!existing) notFound("Lesson section");

  await db.delete(lessonSections).where(eq(lessonSections.id, sectionId));
  await resequenceLessonSections(existing.lessonId);
  await recordAdminAudit(context, "developer.lesson.section.delete", "lesson_section", sectionId, {
    lessonId: existing.lessonId,
  });
  return { ok: true };
}

/** Swaps a section with its neighbour and returns the refreshed list. */
export async function moveLessonSection(
  lessonId: string,
  sectionId: string,
  direction: "up" | "down",
  context: DeveloperContext,
): Promise<LessonSectionDto[]> {
  await requireLesson(lessonId);
  await resequenceLessonSections(lessonId);

  const rows = await db
    .select({ id: lessonSections.id, position: lessonSections.position })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.position), asc(lessonSections.id));
  const index = rows.findIndex((row) => row.id === sectionId);
  if (index < 0) notFound("Lesson section");

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex >= 0 && targetIndex < rows.length) {
    const current = rows[index];
    const neighbour = rows[targetIndex];
    await db.transaction(async (tx) => {
      await tx.update(lessonSections).set({ position: neighbour.position }).where(eq(lessonSections.id, current.id));
      await tx.update(lessonSections).set({ position: current.position }).where(eq(lessonSections.id, neighbour.id));
    });
    await recordAdminAudit(context, "developer.lesson.section.reorder", "lesson_section", sectionId, {
      lessonId,
      direction,
      position: neighbour.position,
    });
  }

  return listLessonSections(lessonId);
}

/**
 * Publish-readiness checklist for the lesson manager. Required checks block
 * submission; optional checks surface useful context without stopping an
 * internal lesson (which may legitimately have no official curriculum mapping).
 */
export async function getLessonReadiness(lessonId: string): Promise<LessonReadinessDto> {
  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      code: lessons.code,
      status: lessons.status,
      isPublished: lessons.isPublished,
      minAge: lessons.minAge,
      maxAge: lessons.maxAge,
      subjectName: subjects.name,
      subjectIsActive: subjects.isActive,
      subjectMinAge: subjects.minAge,
      subjectMaxAge: subjects.maxAge,
    })
    .from(lessons)
    .leftJoin(subjects, eq(subjects.id, lessons.subjectId))
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!lesson) notFound("Lesson");

  const [sectionRows, objectiveRows, mappingRows, classRows] = await Promise.all([
    db
      .select({ id: lessonSections.id, title: lessonSections.title, content: lessonSections.content })
      .from(lessonSections)
      .where(eq(lessonSections.lessonId, lessonId))
      .orderBy(asc(lessonSections.position), asc(lessonSections.id)),
    db.select({ id: lessonObjectives.id }).from(lessonObjectives).where(eq(lessonObjectives.lessonId, lessonId)),
    db
      .select({ id: lessonCurriculumMappings.id })
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, lessonId)),
    db.select({ id: lessonClasses.id }).from(lessonClasses).where(eq(lessonClasses.lessonId, lessonId)),
  ]);

  const ageOverlapsSubject =
    lesson.subjectMinAge === null ||
    lesson.subjectMaxAge === null ||
    (lesson.maxAge >= lesson.subjectMinAge && lesson.minAge <= lesson.subjectMaxAge);
  const ageValid = lesson.minAge >= 3 && lesson.maxAge <= 18 && lesson.minAge <= lesson.maxAge && ageOverlapsSubject;
  const hasContent = sectionRows.some((section) => Boolean(section.content?.trim()));
  const hasCurriculum = objectiveRows.length > 0 || mappingRows.length > 0;

  const checks: LessonReadinessCheck[] = [
    {
      key: "subject",
      label: "Subject is active",
      passed: Boolean(lesson.subjectIsActive),
      detail: lesson.subjectIsActive
        ? `${lesson.subjectName ?? "Subject"} is active.`
        : "Activate the subject before learners can see this lesson.",
      required: true,
    },
    {
      key: "metadata",
      label: "Core details are complete",
      passed: Boolean(lesson.title.trim() && lesson.code.trim()),
      detail: lesson.title.trim() && lesson.code.trim()
        ? "Title and code are set."
        : "Add a title and code.",
      required: true,
    },
    {
      key: "age",
      label: "Age band is valid",
      passed: ageValid,
      detail: ageValid
        ? `${lesson.minAge}–${lesson.maxAge} fits the subject age band.`
        : "The lesson age band must be 3–18, in order, and overlap the subject age band.",
      required: true,
    },
    {
      key: "sections",
      label: "At least one section",
      passed: sectionRows.length > 0,
      detail: sectionRows.length > 0
        ? `${sectionRows.length} section${sectionRows.length === 1 ? "" : "s"} ready.`
        : "Add the first lesson section.",
      required: true,
    },
    {
      key: "content",
      label: "A section has content",
      passed: hasContent,
      detail: hasContent
        ? "Learners will see written content."
        : "Write content for at least one section.",
      required: true,
    },
    {
      key: "curriculum",
      label: "Objectives or curriculum mapping",
      passed: hasCurriculum,
      detail: hasCurriculum
        ? `${objectiveRows.length} objective${objectiveRows.length === 1 ? "" : "s"} and ${mappingRows.length} mapping${mappingRows.length === 1 ? "" : "s"}.`
        : "Optional for internal lessons, but recommended for curriculum reporting.",
      required: false,
    },
    {
      key: "classes",
      label: "Class targeting",
      passed: true,
      detail: classRows.length
        ? `Targets ${classRows.length} school class${classRows.length === 1 ? "" : "es"}.`
        : "Available by age band only (no class restriction).",
      required: false,
    },
    {
      key: "state",
      label: "Review state",
      passed: true,
      detail: `${lesson.status.replaceAll("_", " ")}${lesson.isPublished ? " and published" : ""}.`,
      required: false,
    },
  ];

  return {
    ready: checks.filter((check) => check.required).every((check) => check.passed),
    checks,
  };
}

type LessonTranslationCopy = Record<
  string,
  {
    title?: string;
    description?: string | null;
    sections?: Record<string, { title?: string; content?: string | null }>;
  }
>;

export async function duplicateLessonForDeveloper(
  lessonId: string,
  context: DeveloperContext,
): Promise<DuplicateLessonDto> {
  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson) notFound("Lesson");

  const [classRows, objectiveRows, mappingRows, legacyMappingRows, sectionRows] = await Promise.all([
    db.select({ classId: lessonClasses.classId }).from(lessonClasses).where(eq(lessonClasses.lessonId, lessonId)),
    db
      .select({
        curriculumIndicatorId: lessonObjectives.curriculumIndicatorId,
        learningObjectiveId: lessonObjectives.learningObjectiveId,
        position: lessonObjectives.position,
        description: lessonObjectives.description,
      })
      .from(lessonObjectives)
      .where(eq(lessonObjectives.lessonId, lessonId))
      .orderBy(asc(lessonObjectives.position)),
    db
      .select({
        curriculumId: lessonCurriculumMappings.curriculumId,
        curriculumSubjectId: lessonCurriculumMappings.curriculumSubjectId,
        strandId: lessonCurriculumMappings.strandId,
        subStrandId: lessonCurriculumMappings.subStrandId,
        contentStandardId: lessonCurriculumMappings.contentStandardId,
        curriculumIndicatorId: lessonCurriculumMappings.curriculumIndicatorId,
        learningObjectiveId: lessonCurriculumMappings.learningObjectiveId,
        sourceReference: lessonCurriculumMappings.sourceReference,
      })
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, lessonId)),
    db
      .select({ curriculumSubjectId: lessonCurriculumMap.curriculumSubjectId })
      .from(lessonCurriculumMap)
      .where(eq(lessonCurriculumMap.lessonId, lessonId)),
    db
      .select()
      .from(lessonSections)
      .where(eq(lessonSections.lessonId, lessonId))
      .orderBy(asc(lessonSections.position), asc(lessonSections.id)),
  ]);

  const sectionIds = sectionRows.map((section) => section.id);
  const [resourceRows, exerciseRows] = sectionIds.length
    ? await Promise.all([
        db
          .select()
          .from(lessonResources)
          .where(inArray(lessonResources.lessonSectionId, sectionIds))
          .orderBy(asc(lessonResources.createdAt), asc(lessonResources.id)),
        db
          .select()
          .from(lessonExercises)
          .where(eq(lessonExercises.lessonId, lessonId))
          .orderBy(asc(lessonExercises.position), asc(lessonExercises.id)),
      ])
    : [[], []];

  const baseCode = lesson.code.replace(/-copy(?:-\d+)?$/, "").slice(0, 45) || "lesson";
  let code = `${baseCode}-copy`;
  let counter = 2;
  while (true) {
    const [existing] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.subjectId, lesson.subjectId), eq(lessons.code, code)))
      .limit(1);
    if (!existing) break;
    const suffix = `-copy-${counter++}`;
    code = `${baseCode.slice(0, 60 - suffix.length)}${suffix}`;
  }

  const title = `${lesson.title} (copy)`.slice(0, 200);
  const sectionIdMap = new Map<string, string>();
  let newLessonId = "";

  await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(lessons)
      .values({
        subjectId: lesson.subjectId,
        code,
        title,
        description: lesson.description,
        translations: null,
        difficulty: lesson.difficulty,
        estimatedMinutes: lesson.estimatedMinutes,
        isPublished: false,
        sortOrder: lesson.sortOrder,
        minAge: lesson.minAge,
        maxAge: lesson.maxAge,
        xpReward: lesson.xpReward,
        status: "draft",
      })
      .$returningId();
    newLessonId = inserted.id;

    if (classRows.length) {
      await tx.insert(lessonClasses).values(
        classRows.map((row) => ({ lessonId: newLessonId, classId: row.classId })),
      );
    }
    if (objectiveRows.length) {
      await tx.insert(lessonObjectives).values(
        objectiveRows.map((row, index) => ({
          lessonId: newLessonId,
          curriculumIndicatorId: row.curriculumIndicatorId,
          learningObjectiveId: row.learningObjectiveId,
          position: index + 1,
          description: row.description,
        })),
      );
    }
    if (mappingRows.length) {
      await tx.insert(lessonCurriculumMappings).values(
        mappingRows.map((row) => ({ lessonId: newLessonId, ...row })),
      );
    }
    if (legacyMappingRows.length) {
      await tx.insert(lessonCurriculumMap).values(
        legacyMappingRows.map((row) => ({ lessonId: newLessonId, curriculumSubjectId: row.curriculumSubjectId })),
      );
    }

    for (const section of sectionRows) {
      const [sectionInserted] = await tx
        .insert(lessonSections)
        .values({
          lessonId: newLessonId,
          position: section.position,
          title: section.title,
          content: section.content,
          examples: section.examples,
        })
        .$returningId();
      sectionIdMap.set(section.id, sectionInserted.id);

      const resources = resourceRows.filter((row) => row.lessonSectionId === section.id);
      if (resources.length) {
        await tx.insert(lessonResources).values(
          resources.map((row) => ({
            lessonSectionId: sectionInserted.id,
            type: row.type,
            url: row.url,
            title: row.title,
          })),
        );
      }
      const exercises = exerciseRows.filter((row) => row.sectionId === section.id);
      if (exercises.length) {
        await tx.insert(lessonExercises).values(
          exercises.map((row, index) => ({
            lessonId: newLessonId,
            sectionId: sectionInserted.id,
            position: index + 1,
            prompt: row.prompt,
            expectedAnswer: row.expectedAnswer,
          })),
        );
      }
    }

    const translations = lesson.translations as LessonTranslationCopy | null;
    if (translations && Object.keys(translations).length) {
      const remapped: LessonTranslationCopy = {};
      for (const [language, copy] of Object.entries(translations)) {
        remapped[language] = {
          ...copy,
          ...(copy.sections
            ? {
                sections: Object.fromEntries(
                  Object.entries(copy.sections)
                    .filter(([oldId]) => sectionIdMap.has(oldId))
                    .map(([oldId, value]) => [sectionIdMap.get(oldId)!, value]),
                ),
              }
            : {}),
        };
      }
      await tx.update(lessons).set({ translations: remapped }).where(eq(lessons.id, newLessonId));
    }
  });

  await recordAdminAudit(context, "developer.lesson.duplicate", "lesson", newLessonId, {
    sourceLessonId: lessonId,
    code,
    sectionCount: sectionRows.length,
    objectiveCount: objectiveRows.length,
    mappingCount: mappingRows.length,
  });

  return {
    id: newLessonId,
    code,
    title,
    sectionCount: sectionRows.length,
    objectiveCount: objectiveRows.length,
    mappingCount: mappingRows.length,
    resourceCount: resourceRows.length,
    exerciseCount: exerciseRows.length,
  };
}

/**
 * Vercel Blob is used when BLOB_READ_WRITE_TOKEN is configured; otherwise
 * assets stay in the database so local development and tests need no account.
 */
function blobToken(): string | undefined {
  return process.env.BLOB_READ_WRITE_TOKEN?.trim() || undefined;
}

async function uploadAssetToBlob(
  id: string,
  fileName: string,
  mimeType: string,
  buffer: Buffer,
): Promise<string | null> {
  const token = blobToken();
  if (!token) return null;
  const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120) || "asset";
  const pathname = `makenna-lab/developer-assets/${id}/${safeName}`;
  try {
    const blob = await put(pathname, buffer, {
      access: "private",
      contentType: mimeType,
      token,
    });
    return blob.url;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Store may be configured as public; retry with public access.
    if (/private access on a public store|public access/i.test(message)) {
      const blob = await put(pathname, buffer, {
        access: "public",
        contentType: mimeType,
        token,
      });
      return blob.url;
    }
    throw error;
  }
}

function decodeAsset(contentBase64: string): Buffer {
  const clean = contentBase64.replace(/\s/g, "");
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    invalid("Invalid file encoding.");
  }
  const buffer = Buffer.from(clean, "base64");
  if (buffer.length === 0 || buffer.length > MAX_ASSET_BYTES) {
    invalid("Files must be between 1 byte and 2 MB.");
  }
  if (buffer.toString("base64") !== clean) {
    invalid("Invalid file encoding.");
  }
  return buffer;
}

function getResourceType(mimeType: string): string {
  return ALLOWED_ASSET_MIMES.has(mimeType) ? resourceTypeForMime(mimeType) : "file";
}

function startsWithBytes(buffer: Buffer, bytes: number[]): boolean {
  return buffer.length >= bytes.length && bytes.every((byte, index) => buffer[index] === byte);
}

/** Sniffs the uploaded bytes so a declared MIME type cannot be spoofed. */
function sniffAssetMime(buffer: Buffer): string | null {
  if (startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWithBytes(buffer, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWithBytes(buffer, [0x47, 0x49, 0x46, 0x38, 0x37]) || startsWithBytes(buffer, [0x47, 0x49, 0x46, 0x38, 0x39])) {
    return "image/gif";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") {
    const brand = buffer.toString("ascii", 8, 12);
    if (/^(avif|avis|mif1|msf1)$/i.test(brand)) return "image/avif";
    if (/^(isom|iso2|mp41|mp42|avc1|M4V |M4A )/i.test(brand)) return "video/mp4";
  }
  if (startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";

  const text = buffer.toString("utf8");
  if (!text.includes("\u0000") && !/<\s*(?:script|html|svg|iframe|object|embed)\b/i.test(text)) {
    return "text";
  }
  return null;
}

function declaredMimeMatches(declared: string, sniffed: string | null): boolean {
  if (!sniffed) return false;
  if (sniffed === "text") return declared.startsWith("text/");
  return declared === sniffed;
}

async function getResourceAssetDto(id: string): Promise<ResourceAssetDto> {
  const [asset] = await db
    .select({
      id: resourceAssets.id,
      fileName: resourceAssets.fileName,
      mimeType: resourceAssets.mimeType,
      sizeBytes: resourceAssets.sizeBytes,
      createdAt: resourceAssets.createdAt,
    })
    .from(resourceAssets)
    .where(eq(resourceAssets.id, id))
    .limit(1);
  if (!asset) notFound("Resource asset");
  return asset;
}

export async function createResourceAsset(
  input: ResourceAssetInput,
  context: DeveloperContext,
): Promise<ResourceAssetDto> {
  if (!ALLOWED_ASSET_MIMES.has(input.mimeType)) {
    invalid("Unsupported file type.");
  }
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 0 || input.sizeBytes > MAX_ASSET_BYTES) {
    invalid("Files must be 2 MB or smaller.");
  }
  const buffer = decodeAsset(input.contentBase64);
  if (buffer.length !== input.sizeBytes) {
    invalid("Declared file size does not match the uploaded file.");
  }
  if (!declaredMimeMatches(input.mimeType, sniffAssetMime(buffer))) {
    invalid("File contents do not match the declared file type.");
  }

  const id = crypto.randomUUID();
  const blobUrl = await uploadAssetToBlob(id, input.fileName, input.mimeType, buffer);
  await db.insert(resourceAssets).values({
    id,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: buffer.length,
    contentBase64: buffer.toString("base64"),
    blobUrl,
    createdBy: context.user.id,
  });

  try {
    await recordAdminAudit(context, "developer.resource.create", "resource_asset", id, {
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: buffer.length,
      storage: blobUrl ? "vercel_blob" : "database",
      type: getResourceType(input.mimeType),
    });
  } catch (auditError) {
    console.error("[developer] resource asset audit failed", auditError);
  }
  return getResourceAssetDto(id);
}

/** Only used by the authenticated asset-serving route; never placed in a list DTO. */
export async function getResourceAsset(id: string): Promise<StoredAssetDto> {
  const [asset] = await db
    .select({
      mimeType: resourceAssets.mimeType,
      contentBase64: resourceAssets.contentBase64,
      blobUrl: resourceAssets.blobUrl,
    })
    .from(resourceAssets)
    .where(eq(resourceAssets.id, id))
    .limit(1);
  if (!asset) notFound("Resource asset");
  return {
    mimeType: asset.mimeType,
    contentBase64: asset.contentBase64,
    blobUrl: asset.blobUrl,
  };
}

/** Only the authenticated asset-serving route may load the stored bytes. */
export async function readResourceAssetBytes(id: string): Promise<{
  mimeType: string;
  bytes: ArrayBuffer;
}> {
  const [asset] = await db
    .select({
      mimeType: resourceAssets.mimeType,
      sizeBytes: resourceAssets.sizeBytes,
      contentBase64: resourceAssets.contentBase64,
      blobUrl: resourceAssets.blobUrl,
    })
    .from(resourceAssets)
    .where(eq(resourceAssets.id, id))
    .limit(1);
  if (!asset) notFound("Resource asset");
  if (!ALLOWED_ASSET_MIMES.has(asset.mimeType)) invalid("Unsupported file type.");

  let bytes: ArrayBuffer | null = null;
  if (asset.blobUrl) {
    try {
      const token = blobToken();
      const attempts: Array<{ access: "private" | "public" }> = token
        ? [{ access: "private" }, { access: "public" }]
        : [{ access: "public" }];
      for (const attempt of attempts) {
        try {
          const stored = await get(asset.blobUrl, { access: attempt.access, token, useCache: false });
          if (stored && stored.statusCode === 200) {
            bytes = await new Response(stored.stream).arrayBuffer();
            break;
          }
          break;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (attempt.access === "public") throw new AuthError("internal_error", "Stored file is unavailable.");
          if (!/private access on a public store|public access|not found|unavailable/i.test(message)) throw error;
        }
      }
    } catch {
      // Blob read failed for any reason — fall back to the stored DB bytes.
      bytes = null;
    }
  }
  if (!bytes || bytes.byteLength === 0) {
    if (asset.contentBase64) {
      const decoded = Buffer.from(asset.contentBase64, "base64");
      bytes = decoded.buffer.slice(
        decoded.byteOffset,
        decoded.byteOffset + decoded.byteLength,
      ) as ArrayBuffer;
    }
  }
  if (!bytes || bytes.byteLength === 0) {
    throw new AuthError("internal_error", "Stored file is unavailable.");
  }

  if (bytes.byteLength !== asset.sizeBytes) {
    console.error("[developer-admin] resource asset integrity mismatch", {
      assetId: id,
      bytesLength: bytes.byteLength,
      sizeBytes: asset.sizeBytes,
      source: asset.blobUrl ? "blob" : "contentBase64",
    });
    throw new AuthError("internal_error", "Stored file failed its integrity check.");
  }
  return { mimeType: asset.mimeType, bytes };
}

export async function deleteResourceAsset(
  id: string,
  context: DeveloperContext,
): Promise<{ ok: true }> {
  const [asset] = await db
    .select({ blobUrl: resourceAssets.blobUrl })
    .from(resourceAssets)
    .where(eq(resourceAssets.id, id))
    .limit(1);
  if (!asset) notFound("Resource asset");

  if (asset.blobUrl) {
    const token = blobToken();
    if (token) {
      await del(asset.blobUrl, { token });
    }
  }
  await db.delete(resourceAssets).where(eq(resourceAssets.id, id));
  await recordAdminAudit(context, "developer.resource.delete", "resource_asset", id, { id });
  return { ok: true };
}

export async function listAiConversations(
  input: AdminListInput,
): Promise<ListResult<AiConversationDto>> {
  const conditions: SQL[] = [];
  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${users.email}) like ${term}`,
        sql`lower(coalesce(${users.fullName}, '')) like ${term}`,
        sql`lower(coalesce(${children.firstName}, '')) like ${term}`,
        sql`lower(coalesce(${children.lastName}, '')) like ${term}`,
        sql`lower(${aiConversations.id}) like ${term}`,
      )!,
    );
  }
  if (input.filter) {
    conditions.push(
      or(eq(aiConversations.userId, input.filter), eq(aiConversations.childId, input.filter))!,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiConversations)
    .leftJoin(users, eq(users.id, aiConversations.userId))
    .leftJoin(children, eq(children.id, aiConversations.childId))
    .where(where);
  const pagination = buildPagination(toNumber(countRow?.value), input);

  const rows = await db
    .select({
      id: aiConversations.id,
      userId: aiConversations.userId,
      userEmail: users.email,
      childId: aiConversations.childId,
      childName: children.firstName,
      createdAt: aiConversations.createdAt,
      updatedAt: aiConversations.updatedAt,
    })
    .from(aiConversations)
    .leftJoin(users, eq(users.id, aiConversations.userId))
    .leftJoin(children, eq(children.id, aiConversations.childId))
    .where(where)
    .orderBy(desc(aiConversations.createdAt), desc(aiConversations.id))
    .limit(pagination.pageSize)
    .offset((pagination.page - 1) * pagination.pageSize);

  if (rows.length === 0) return { items: [], pagination };

  const stats = await db
    .select({
      conversationId: aiMessages.conversationId,
      messageCount: sql<number>`count(*)`,
      lastMessageAt: sql<Date | null>`max(${aiMessages.createdAt})`,
    })
    .from(aiMessages)
    .where(inArray(aiMessages.conversationId, rows.map((row) => row.id)))
    .groupBy(aiMessages.conversationId);
  const statsMap = new Map(stats.map((row) => [row.conversationId, row]));

  return {
    items: rows.map((row) => {
      const stat = statsMap.get(row.id);
      return {
        ...row,
        childName: row.childName ?? null,
        messageCount: toNumber(stat?.messageCount),
        lastMessageAt: asDate(stat?.lastMessageAt),
      };
    }),
    pagination,
  };
}

export async function getAiConversation(id: string): Promise<AiConversationDetailDto> {
  const [row] = await db
    .select({
      id: aiConversations.id,
      userId: aiConversations.userId,
      userEmail: users.email,
      childId: aiConversations.childId,
      childName: children.firstName,
      createdAt: aiConversations.createdAt,
      updatedAt: aiConversations.updatedAt,
    })
    .from(aiConversations)
    .leftJoin(users, eq(users.id, aiConversations.userId))
    .leftJoin(children, eq(children.id, aiConversations.childId))
    .where(eq(aiConversations.id, id))
    .limit(1);
  if (!row) notFound("AI conversation");

  const messages = await db
    .select({
      id: aiMessages.id,
      role: aiMessages.role,
      content: aiMessages.content,
      modelName: aiMessages.modelName,
      createdAt: aiMessages.createdAt,
    })
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, id))
    .orderBy(asc(aiMessages.createdAt), asc(aiMessages.id))
    .limit(500);

  return {
    ...row,
    childName: row.childName ?? null,
    provider: resolveAiProvider(),
    messageCount: messages.length,
    lastMessageAt: messages.at(-1)?.createdAt ?? null,
    messages,
  };
}

export async function listAiSafetyEvents(
  input: AdminListInput,
): Promise<ListResult<AiSafetyEventDto>> {
  const conditions: SQL[] = [];
  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${users.email}) like ${term}`,
        sql`lower(coalesce(${users.fullName}, '')) like ${term}`,
        sql`lower(${aiSafetyEvents.eventType}) like ${term}`,
        sql`lower(${aiSafetyEvents.severity}) like ${term}`,
      )!,
    );
  }
  if (input.filter) {
    if (input.filter === "resolved" || input.filter === "unresolved") {
      conditions.push(eq(aiSafetyEvents.resolved, input.filter === "resolved"));
    } else {
      conditions.push(
        or(eq(aiSafetyEvents.severity, input.filter), eq(aiSafetyEvents.eventType, input.filter))!,
      );
    }
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiSafetyEvents)
    .leftJoin(users, eq(users.id, aiSafetyEvents.userId))
    .where(where);
  const pagination = buildPagination(toNumber(countRow?.value), input);

  const rows = await db
    .select({
      id: aiSafetyEvents.id,
      userId: aiSafetyEvents.userId,
      userEmail: users.email,
      eventType: aiSafetyEvents.eventType,
      severity: aiSafetyEvents.severity,
      details: aiSafetyEvents.details,
      resolved: aiSafetyEvents.resolved,
      createdAt: aiSafetyEvents.createdAt,
    })
    .from(aiSafetyEvents)
    .leftJoin(users, eq(users.id, aiSafetyEvents.userId))
    .where(where)
    .orderBy(desc(aiSafetyEvents.createdAt), desc(aiSafetyEvents.id))
    .limit(pagination.pageSize)
    .offset((pagination.page - 1) * pagination.pageSize);

  return {
    items: rows.map((row) => ({
      ...row,
      details: redactConfig(parseJsonObject(row.details)) as Record<string, unknown>,
    })),
    pagination,
  };
}

export async function reviewGeneratedContent(
  id: string,
  decision: "approved" | "rejected",
  context: DeveloperContext,
  note?: string,
): Promise<AiGeneratedContentReviewDto> {
  const [content] = await db
    .select({
      id: aiGeneratedContent.id,
      jobId: aiGeneratedContent.jobId,
      contentType: aiGeneratedContent.contentType,
      content: aiGeneratedContent.content,
      metadata: aiGeneratedContent.metadata,
      reviewStatus: aiGeneratedContent.reviewStatus,
      safetyStatus: aiGeneratedContent.safetyStatus,
      contentHash: aiGeneratedContent.contentHash,
      publishedAt: aiGeneratedContent.publishedAt,
    })
    .from(aiGeneratedContent)
    .where(eq(aiGeneratedContent.id, id))
    .limit(1);
  if (!content) notFound("AI generated content");
  if (content.publishedAt) {
    throw new AuthError("invalid_input", "Published AI content cannot be reviewed again.");
  }
  if (content.safetyStatus === "blocked") {
    throw new AuthError("invalid_input", "Content blocked by moderation cannot be approved.");
  }
  if (decision === "approved") {
    if (
      content.contentHash &&
      !generatedContentHashMatches(content.contentType, parseJsonObject(content.content), content.contentHash)
    ) {
      throw new AuthError(
        "invalid_input",
        "Content changed after moderation. Regenerate or re-screen it before approval.",
      );
    }
    const status = content.safetyStatus ?? "";
    // Legacy rows have no content hash and used "pending"; an administrator
    // could moderate those manually. Hashed content needs a real verdict.
    if (!["safe", "review", "pending"].includes(status) || (content.contentHash && status === "pending")) {
      throw new AuthError("invalid_input", "Content must pass moderation before approval.");
    }
  }

  const now = new Date();
  await db
    .update(aiGeneratedContent)
    .set({ reviewStatus: decision, reviewedAt: now, reviewedBy: context.user.id })
    .where(eq(aiGeneratedContent.id, id));
  await db
    .update(aiGenerationJobs)
    .set({
      status: "completed",
      resultContentId: content.id,
      updatedAt: now,
    })
    .where(eq(aiGenerationJobs.id, content.jobId));

  await recordAdminAudit(context, `developer.ai.review.${decision}`, "ai_generated_content", id, {
    jobId: content.jobId,
    previousStatus: content.reviewStatus,
    decision,
    ...(note ? { note } : {}),
  });

  return {
    id: content.id,
    jobId: content.jobId,
    contentType: content.contentType,
    reviewStatus: decision,
    reviewedAt: now,
    reviewedBy: context.user.id,
    content: redactConfig(content.content),
    metadata: redactConfig(content.metadata),
  };
}

export async function resolveSafetyEvent(
  id: string,
  context: DeveloperContext,
  note?: string,
): Promise<AiSafetyEventDto> {
  const [event] = await db
    .select({ id: aiSafetyEvents.id, resolved: aiSafetyEvents.resolved })
    .from(aiSafetyEvents)
    .where(eq(aiSafetyEvents.id, id))
    .limit(1);
  if (!event) notFound("AI safety event");

  const resolved = !event.resolved;
  await db.update(aiSafetyEvents).set({ resolved }).where(eq(aiSafetyEvents.id, id));
  await recordAdminAudit(context, "developer.ai.safety.resolve", "ai_safety_event", id, {
    previousResolved: event.resolved,
    resolved,
    ...(note ? { note } : {}),
  });

  const [updated] = await db
    .select({
      id: aiSafetyEvents.id,
      userId: aiSafetyEvents.userId,
      userEmail: users.email,
      eventType: aiSafetyEvents.eventType,
      severity: aiSafetyEvents.severity,
      details: aiSafetyEvents.details,
      resolved: aiSafetyEvents.resolved,
      createdAt: aiSafetyEvents.createdAt,
    })
    .from(aiSafetyEvents)
    .leftJoin(users, eq(users.id, aiSafetyEvents.userId))
    .where(eq(aiSafetyEvents.id, id))
    .limit(1);
  if (!updated) notFound("AI safety event");
  return {
    ...updated,
    details: redactConfig(parseJsonObject(updated.details)) as Record<string, unknown>,
  };
}

export async function getDeveloperSettings(): Promise<DeveloperSettingsDto> {
  const [settingRows, flagRows] = await Promise.all([
    db
      .select({
        id: systemSettings.id,
        key: systemSettings.key,
        value: systemSettings.value,
        createdAt: systemSettings.createdAt,
        updatedAt: systemSettings.updatedAt,
      })
      .from(systemSettings)
      .orderBy(asc(systemSettings.key)),
    db
      .select({
        id: featureFlags.id,
        key: featureFlags.key,
        enabled: featureFlags.enabled,
        rolloutPercent: featureFlags.rolloutPercent,
        description: featureFlags.description,
        createdAt: featureFlags.createdAt,
        updatedAt: featureFlags.updatedAt,
      })
      .from(featureFlags)
      .orderBy(asc(featureFlags.key)),
  ]);

  return {
    settings: settingRows.map((row): SystemSettingDto | RedactedDto =>
      SENSITIVE_KEY.test(row.key) ? { redacted: true } : row,
    ),
    featureFlags: flagRows.map((row): FeatureFlagDto | RedactedDto =>
      SENSITIVE_KEY.test(row.key) ? { redacted: true } : row,
    ),
  };
}

export async function upsertDeveloperSetting(
  key: string,
  value: string,
  context: DeveloperContext,
): Promise<SystemSettingDto> {
  if (!SETTING_ALLOWLIST.has(key)) {
    invalid("This setting cannot be changed from the developer portal.");
  }
  const now = new Date();
  await db
    .insert(systemSettings)
    .values({ key, value, createdAt: now, updatedAt: now })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: now } });

  if (key === MAINTENANCE_MODE_KEY || key === MAINTENANCE_MESSAGE_KEY) {
    invalidateMaintenanceCache();
  }

  await recordAdminAudit(context, "developer.settings.update", "system_setting", key, {
    key,
    ...(key === MAINTENANCE_MODE_KEY ? { value } : {}),
  });

  const [row] = await db
    .select({
      id: systemSettings.id,
      key: systemSettings.key,
      value: systemSettings.value,
      createdAt: systemSettings.createdAt,
      updatedAt: systemSettings.updatedAt,
    })
    .from(systemSettings)
    .where(eq(systemSettings.key, key))
    .limit(1);
  if (!row) notFound("System setting");
  return row;
}

export type DatabaseResetPreview = {
  developerAccounts: string[];
  counts: Record<string, number>;
};

export type DatabaseResetResult = {
  ok: true;
  clearedTables: number;
  deletedRows: number;
  keptDeveloperAccounts: string[];
  maintenanceEnabled: true;
};

/** Runs reset work on one pooled connection so session settings like
 * FOREIGN_KEY_CHECKS apply to every statement in the wipe. */
async function withResetConnection<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    return await work(connection);
  } finally {
    connection.release();
  }
}

async function queryDeveloperAccounts(connection: PoolConnection): Promise<string[]> {
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT DISTINCT users.email AS email
       FROM users
       INNER JOIN user_roles ON user_roles.user_id = users.id
       INNER JOIN roles ON roles.id = user_roles.role_id
      WHERE roles.code = 'super_admin'
      ORDER BY users.email`,
  );
  return rows.map((row) => String(row.email));
}

/**
 * Read-only preview of a reset: the developer accounts that will survive and
 * a roll-up of the data that will be deleted. Shown before the confirmation
 * field is enabled.
 */
export async function getDatabaseResetPreview(): Promise<DatabaseResetPreview> {
  return withResetConnection(async (connection) => {
    const [tableRows] = await connection.query<RowDataPacket[]>(
      `SELECT TABLE_NAME AS tableName
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
    );
    const tableNames = new Set(tableRows.map((row) => String(row.tableName)));
    const developerAccounts = await queryDeveloperAccounts(connection);

    const counts: Record<string, number> = {};
    for (const table of RESET_PREVIEW_TABLES) {
      if (!tableNames.has(table)) continue;
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS total FROM \`${table}\``,
      );
      counts[table] = toNumber(rows[0]?.total);
    }
    return { developerAccounts, counts };
  });
}

/**
 * Wipes every table except the developer account and the identity scaffolding
 * it needs to sign back in. Maintenance mode is switched on first so learners
 * cannot read or write half-deleted data while the wipe runs.
 */
export async function resetDatabase(
  context: DeveloperContext,
  confirmation: string,
): Promise<DatabaseResetResult> {
  if (!context.user.roles.includes("super_admin")) {
    throw new AuthError("unauthorized", "Only a verified developer may reset the database.");
  }
  if (confirmation.trim().toUpperCase() !== "RESET DATABASE") {
    invalid("Type RESET DATABASE to confirm the wipe.");
  }

  const wiped = await withResetConnection(async (connection) => {
    const developerAccounts = await queryDeveloperAccounts(connection);
    const [developerRows] = await connection.query<RowDataPacket[]>(
      `SELECT DISTINCT users.id AS id
         FROM users
         INNER JOIN user_roles ON user_roles.user_id = users.id
         INNER JOIN roles ON roles.id = user_roles.role_id
        WHERE roles.code = 'super_admin'`,
    );
    const developerIds = [...new Set(developerRows.map((row) => String(row.id)))];
    if (developerIds.length === 0) {
      invalid("No developer account was found, so the reset was cancelled.");
    }

    const placeholders = developerIds.map(() => "?").join(", ");
    const [tableRows] = await connection.query<RowDataPacket[]>(
      `SELECT TABLE_NAME AS tableName
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
    );
    const tableNames = tableRows.map((row) => String(row.tableName));

    let clearedTables = 0;
    let deletedRows = 0;
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    try {
      // Persist maintenance mode before deleting anything so the platform is
      // already closed while the wipe is in progress.
      await connection.query(
        `INSERT INTO \`system_settings\` (\`id\`, \`key\`, \`value\`, \`created_at\`, \`updated_at\`)
         VALUES (UUID(), ?, 'on', NOW(), NOW())
         ON DUPLICATE KEY UPDATE \`value\` = 'on', \`updated_at\` = NOW()`,
        [MAINTENANCE_MODE_KEY],
      );

      for (const table of tableNames) {
        if (RESET_PRESERVED_TABLES.has(table)) continue;
        const [result] = await connection.query<ResultSetHeader>(
          `DELETE FROM \`${table}\``,
        );
        clearedTables += 1;
        deletedRows += result.affectedRows;
      }

      const scopedDeletes: Array<[table: string, userColumn: string]> = [
        ["users", "id"],
        ["user_roles", "user_id"],
        ["sessions", "user_id"],
        ["admin_permissions", "admin_user_id"],
        ["super_admin_mfa", "user_id"],
      ];
      for (const [table, userColumn] of scopedDeletes) {
        if (!tableNames.includes(table)) continue;
        const [result] = await connection.query<ResultSetHeader>(
          `DELETE FROM \`${table}\` WHERE \`${userColumn}\` NOT IN (${placeholders})`,
          developerIds,
        );
        clearedTables += 1;
        deletedRows += result.affectedRows;
      }

      const [settingsResult] = await connection.query<ResultSetHeader>(
        `DELETE FROM \`system_settings\` WHERE \`key\` NOT IN (?, ?)`,
        [MAINTENANCE_MODE_KEY, MAINTENANCE_MESSAGE_KEY],
      );
      clearedTables += 1;
      deletedRows += settingsResult.affectedRows;
    } finally {
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    }

    return { clearedTables, deletedRows, developerAccounts };
  });

  invalidateMaintenanceCache();

  await recordAdminAudit(context, "developer.database.reset", "database", "all", {
    clearedTables: wiped.clearedTables,
    deletedRows: wiped.deletedRows,
    keptDeveloperAccounts: wiped.developerAccounts.length,
    maintenanceEnabled: true,
  });

  return {
    ok: true,
    clearedTables: wiped.clearedTables,
    deletedRows: wiped.deletedRows,
    keptDeveloperAccounts: wiped.developerAccounts,
    maintenanceEnabled: true,
  };
}

export async function broadcastNotification(
  input: BroadcastNotificationInput,
  context: DeveloperContext,
): Promise<BroadcastResult> {
  const type = input.type?.trim() || "announcement";
  const body = input.body?.trim() || null;
  const attachments = notificationAttachmentsSchema.parse(input.attachments ?? []);
  const sendEmail = input.sendEmail !== false;
  const ctaLabel = input.ctaLabel?.trim().slice(0, 40) || "View notification";
  const parentCtaUrl = broadcastCtaUrl(input.ctaUrl, "/parent/notifications");
  const studentCtaUrl = broadcastCtaUrl(input.ctaUrl, "/student/notifications");
  for (const attachment of attachments) {
    let url: URL;
    try {
      url = new URL(attachment.url);
    } catch {
      invalid("One or more notification attachments are invalid.");
    }
    if (
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".public.blob.vercel-storage.com") ||
      !url.pathname.startsWith(`/makenna-lab/notification-broadcasts/${context.user.id}/`)
    ) {
      invalid("Only files uploaded for this notification can be attached.");
    }
  }
  let parentUserIds: string[] = [];
  let childIds: string[] = [];
  let audience: BroadcastResult["audience"];

  if (input.userId) {
    // A single account always wins; the audience selector is ignored so an
    // explicit ID can never fan out to a whole role.
    await requireUser(input.userId);
    parentUserIds = [input.userId];
    audience = "single_user";
  } else {
    audience = input.audience ?? "all_active_parents";
    const wantsParents = audience === "all_active_parents" || audience === "all_families";
    const wantsStudents = audience === "all_active_students" || audience === "all_families";
    const [activeParents, activeChildren, learnerFamilies] = await Promise.all([
      wantsParents ? getActiveParentUserIds() : Promise.resolve([]),
      wantsStudents ? getActiveChildIds() : Promise.resolve([]),
      wantsStudents && input.includeLearnerFamilies !== false && sendEmail
        ? getActiveChildParentUserIds()
        : Promise.resolve([]),
    ]);
    parentUserIds = [...new Set([...activeParents, ...learnerFamilies])];
    childIds = activeChildren;
  }

  // Parents read `notifications`; learners read their own `studentNotifications`
  // inbox, so both inboxes can show a broadcast from the same sender.
  for (let index = 0; index < parentUserIds.length; index += 100) {
    const batch = parentUserIds.slice(index, index + 100);
    await db.insert(notifications).values(
      batch.map((userId) => ({
        userId,
        type,
        title: input.title,
        body,
        senderName: DEVELOPER_NOTIFICATION_SENDER,
        attachments: attachments.length ? attachments : null,
        actionLabel: ctaLabel,
        actionUrl: parentCtaUrl,
        read: false,
      })),
    );
  }
  for (let index = 0; index < childIds.length; index += 100) {
    const batch = childIds.slice(index, index + 100);
    await db.insert(studentNotifications).values(
      batch.map((childId) => ({
        childId,
        type,
        title: input.title,
        body,
        senderName: DEVELOPER_NOTIFICATION_SENDER,
        attachments: attachments.length ? attachments : null,
        actionLabel: ctaLabel,
        actionUrl: studentCtaUrl,
        read: false,
      })),
    );
  }

  if (parentUserIds.length > 0) {
    void sendPushToUsers(parentUserIds, {
      title: `${DEVELOPER_NOTIFICATION_SENDER}: ${input.title}`.slice(0, 120),
      body: body ?? undefined,
      url: "/parent/notifications",
      tag: "makenna-broadcast",
      eventType: type,
    }).catch(() => undefined);
  }
  if (childIds.length > 0) {
    void sendPushToChildren(childIds, {
      title: `${DEVELOPER_NOTIFICATION_SENDER}: ${input.title}`.slice(0, 120),
      body: body ?? undefined,
      url: "/student/notifications",
      tag: "makenna-broadcast",
      eventType: type,
    }).catch(() => undefined);
  }

  let emailSent = 0;
  let emailFailed = 0;
  let emailSkipped = 0;
  let emailRecipientsCount = 0;
  if (sendEmail && parentUserIds.length > 0) {
    const emailRecipients = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(inArray(users.id, parentUserIds), eq(users.status, "active")))
      .then((recipients) => recipients.filter((recipient) => !isSelfSignupGuardianEmail(recipient.email)));
    emailRecipientsCount = emailRecipients.length;
    for (let index = 0; index < emailRecipients.length; index += 5) {
      const batch = emailRecipients.slice(index, index + 5);
      const results = await Promise.allSettled(
        batch.map((recipient) =>
          sendDeveloperBroadcastEmail({
            to: recipient.email,
            title: input.title,
            body: body ?? "",
            attachments,
            ctaLabel,
            ctaUrl: parentCtaUrl,
          }),
        ),
      );
      for (let resultIndex = 0; resultIndex < results.length; resultIndex += 1) {
        const result = results[resultIndex];
        if (result.status === "rejected") {
          emailFailed += 1;
          console.error("[developer-broadcast] email delivery failed", {
            recipientId: batch[resultIndex].id,
          });
        } else if (result.value.delivered) {
          emailSent += 1;
        } else {
          emailSkipped += 1;
        }
      }
    }
  }

  await recordAdminAudit(context, "developer.notification.broadcast", "notification", input.userId ?? "all", {
    audience,
    type,
    title: input.title,
    recipientCount: parentUserIds.length + childIds.length,
    parentCount: parentUserIds.length,
    childCount: childIds.length,
    attachmentCount: attachments.length,
    emailSent,
    emailFailed,
    emailSkipped,
    emailRecipients: emailRecipientsCount,
    ...(input.userId ? { userId: input.userId } : {}),
  });

  return {
    ok: true,
    sent: parentUserIds.length + childIds.length,
    audience,
    parentCount: parentUserIds.length,
    childCount: childIds.length,
    emailSent,
    emailFailed,
    emailSkipped,
    emailRecipients: emailRecipientsCount,
    ...(input.userId ? { userId: input.userId } : {}),
  };
}
