import "server-only";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  childAccountRequests,
  classes,
  notifications,
  parentProfiles,
  users,
} from "@/lib/db/schema";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext } from "@/lib/developer/dto";
import { assertAgeEligible, getEligibilityPolicy } from "@/lib/parent/policy";
import { decryptValue, encryptValue } from "@/lib/security/secret-box";
import { createDeveloperChild, type DeveloperChildCreateResult } from "@/services/developer-child";
import type { ChildAccountRequestInput } from "@/lib/validation/parent";
import type { DeveloperChildRequestApproveInput } from "@/lib/validation/developer";

export type ChildRequestStatus = "pending" | "approved" | "rejected";

export type ParentChildRequestDto = {
  id: string;
  fullName: string;
  gender: string;
  ageYears: number;
  classId: string | null;
  className: string;
  status: ChildRequestStatus;
  reviewNote: string | null;
  childUsername: string | null;
  hasPin: boolean;
  pinViewedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type DeveloperChildRequestDto = ParentChildRequestDto & {
  parentName: string;
  parentEmail: string;
  parentUserId: string;
};

export type DeveloperChildRequestList = {
  items: DeveloperChildRequestDto[];
  pendingCount: number;
};

const MAX_PENDING_REQUESTS = 5;

function invalid(message: string): never {
  throw new AuthError("invalid_input", message);
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function toParentDto(row: {
  id: string;
  fullName: string;
  gender: string;
  ageYears: number;
  classId: string | null;
  className: string;
  status: string;
  reviewNote: string | null;
  childUsername: string | null;
  pinCiphertext: string | null;
  pinViewedAt: Date | null;
  reviewedAt: Date | null;
  createdAt: Date;
}): ParentChildRequestDto {
  return {
    id: row.id,
    fullName: row.fullName,
    gender: row.gender,
    ageYears: row.ageYears,
    classId: row.classId,
    className: row.className,
    status: row.status as ChildRequestStatus,
    reviewNote: row.reviewNote,
    childUsername: row.childUsername,
    hasPin: Boolean(row.pinCiphertext),
    pinViewedAt: toIso(row.pinViewedAt),
    reviewedAt: toIso(row.reviewedAt),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getParentProfileSummary(userId: string): Promise<{
  parentId: string;
  parentName: string;
  parentEmail: string;
}> {
  const [row] = await db
    .select({
      parentId: parentProfiles.id,
      parentName: parentProfiles.fullName,
      parentEmail: users.email,
    })
    .from(parentProfiles)
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(parentProfiles.userId, userId))
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Parent profile not found.");
  }
  return row;
}

export async function listParentChildRequests(userId: string): Promise<ParentChildRequestDto[]> {
  const profile = await getParentProfileSummary(userId);
  const rows = await db
    .select({
      id: childAccountRequests.id,
      fullName: childAccountRequests.fullName,
      gender: childAccountRequests.gender,
      ageYears: childAccountRequests.ageYears,
      classId: childAccountRequests.classId,
      className: childAccountRequests.className,
      status: childAccountRequests.status,
      reviewNote: childAccountRequests.reviewNote,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
      pinViewedAt: childAccountRequests.pinViewedAt,
      reviewedAt: childAccountRequests.reviewedAt,
      createdAt: childAccountRequests.createdAt,
    })
    .from(childAccountRequests)
    .where(eq(childAccountRequests.parentId, profile.parentId))
    .orderBy(desc(childAccountRequests.createdAt))
    .limit(50);

  return rows.map(toParentDto);
}

export async function createChildAccountRequest(
  userId: string,
  input: ChildAccountRequestInput,
): Promise<ParentChildRequestDto> {
  const profile = await getParentProfileSummary(userId);

  const [schoolClass] = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(eq(classes.id, input.classId))
    .limit(1);
  if (!schoolClass) {
    invalid("Choose a valid class.");
  }

  const policy = await getEligibilityPolicy();
  try {
    assertAgeEligible(input.age, policy);
  } catch (error) {
    invalid(error instanceof Error ? error.message : "This age is not currently supported.");
  }

  const [pendingRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(childAccountRequests)
    .where(
      and(
        eq(childAccountRequests.parentId, profile.parentId),
        eq(childAccountRequests.status, "pending"),
      ),
    );
  if (Number(pendingRow?.value ?? 0) >= MAX_PENDING_REQUESTS) {
    invalid("You already have several requests waiting for review. Please wait for a decision first.");
  }

  const [duplicate] = await db
    .select({ id: childAccountRequests.id })
    .from(childAccountRequests)
    .where(
      and(
        eq(childAccountRequests.parentId, profile.parentId),
        eq(childAccountRequests.status, "pending"),
        sql`lower(${childAccountRequests.fullName}) = ${input.fullName.toLowerCase()}`,
      ),
    )
    .limit(1);
  if (duplicate) {
    invalid("You already have a pending request for this child.");
  }

  const [inserted] = await db
    .insert(childAccountRequests)
    .values({
      parentId: profile.parentId,
      fullName: input.fullName,
      gender: input.gender,
      ageYears: input.age,
      classId: schoolClass.id,
      className: schoolClass.name,
      status: "pending",
    })
    .$returningId();

  const [row] = await db
    .select({
      id: childAccountRequests.id,
      fullName: childAccountRequests.fullName,
      gender: childAccountRequests.gender,
      ageYears: childAccountRequests.ageYears,
      classId: childAccountRequests.classId,
      className: childAccountRequests.className,
      status: childAccountRequests.status,
      reviewNote: childAccountRequests.reviewNote,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
      pinViewedAt: childAccountRequests.pinViewedAt,
      reviewedAt: childAccountRequests.reviewedAt,
      createdAt: childAccountRequests.createdAt,
    })
    .from(childAccountRequests)
    .where(eq(childAccountRequests.id, inserted.id))
    .limit(1);

  if (!row) {
    throw new AuthError("internal_error", "The request was saved but could not be loaded.");
  }
  return toParentDto(row);
}

export async function listDeveloperChildRequests(status: "pending" | "all" = "pending"): Promise<DeveloperChildRequestList> {
  const rows = await db
    .select({
      id: childAccountRequests.id,
      fullName: childAccountRequests.fullName,
      gender: childAccountRequests.gender,
      ageYears: childAccountRequests.ageYears,
      classId: childAccountRequests.classId,
      className: childAccountRequests.className,
      status: childAccountRequests.status,
      reviewNote: childAccountRequests.reviewNote,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
      pinViewedAt: childAccountRequests.pinViewedAt,
      reviewedAt: childAccountRequests.reviewedAt,
      createdAt: childAccountRequests.createdAt,
      parentName: parentProfiles.fullName,
      parentEmail: users.email,
      parentUserId: users.id,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(status === "pending" ? eq(childAccountRequests.status, "pending") : undefined)
    .orderBy(status === "pending" ? asc(childAccountRequests.createdAt) : desc(childAccountRequests.createdAt))
    .limit(100);

  const [pendingRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(childAccountRequests)
    .where(eq(childAccountRequests.status, "pending"));

  return {
    items: rows.map((row) => ({
      ...toParentDto(row),
      parentName: row.parentName,
      parentEmail: row.parentEmail,
      parentUserId: row.parentUserId,
    })),
    pendingCount: Number(pendingRow?.value ?? 0),
  };
}

export async function countPendingChildRequests(): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(childAccountRequests)
    .where(eq(childAccountRequests.status, "pending"));
  return Number(row?.value ?? 0);
}

async function notifyParent(parentUserId: string, title: string, body: string): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId: parentUserId,
      type: "child_request",
      title,
      body,
      read: false,
    });
  } catch (error) {
    // The decision and account are already saved; a notification failure must
    // not turn a successful review into an API error.
    console.error("[child-request] Could not create parent notification:", error);
  }
}

/**
 * Creates the child account with the developer-reviewed details and records the
 * generated PIN (encrypted) on the request so the parent can reveal it later.
 */
export async function approveChildAccountRequest(
  requestId: string,
  input: DeveloperChildRequestApproveInput,
  context: DeveloperContext,
): Promise<{ request: DeveloperChildRequestDto; child: Omit<DeveloperChildCreateResult, "pin"> }> {
  const [row] = await db
    .select({
      id: childAccountRequests.id,
      status: childAccountRequests.status,
      fullName: childAccountRequests.fullName,
      parentUserId: users.id,
      parentName: parentProfiles.fullName,
      parentEmail: users.email,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(childAccountRequests.id, requestId))
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Child account request not found.");
  }
  if (row.status !== "pending") {
    invalid("This request has already been reviewed.");
  }

  const child = await createDeveloperChild(
    {
      fullName: input.fullName,
      gender: input.gender,
      age: input.age,
      classId: input.classId,
      parentName: row.parentName,
      parentEmail: row.parentEmail,
    },
    context,
  );

  let pinCiphertext: string | null = null;
  try {
    pinCiphertext = encryptValue(child.pin);
  } catch (error) {
    // The parent still receives the PIN by email; only the on-page reveal is skipped.
    console.error("[child-request] Could not encrypt PIN for later reveal:", error);
  }

  const now = new Date();
  await db
    .update(childAccountRequests)
    .set({
      status: "approved",
      fullName: input.fullName,
      gender: input.gender,
      ageYears: input.age,
      childId: child.id,
      childUsername: child.username,
      pinCiphertext,
      classId: input.classId,
      className: child.schoolClass,
      reviewedBy: context.user.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(childAccountRequests.id, requestId));

  await recordAdminAudit(context, "developer.child_request.approve", "child_account_request", requestId, {
    childId: child.id,
    username: child.username,
    parentEmail: row.parentEmail,
  });

  await notifyParent(
    row.parentUserId,
    "Child account approved",
    `The account for ${input.fullName} is ready. Open the Child portal page to view the Child ID and PIN.`,
  );

  const [updated] = await db
    .select({
      id: childAccountRequests.id,
      fullName: childAccountRequests.fullName,
      gender: childAccountRequests.gender,
      ageYears: childAccountRequests.ageYears,
      classId: childAccountRequests.classId,
      className: childAccountRequests.className,
      status: childAccountRequests.status,
      reviewNote: childAccountRequests.reviewNote,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
      pinViewedAt: childAccountRequests.pinViewedAt,
      reviewedAt: childAccountRequests.reviewedAt,
      createdAt: childAccountRequests.createdAt,
      parentName: parentProfiles.fullName,
      parentEmail: users.email,
      parentUserId: users.id,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(childAccountRequests.id, requestId))
    .limit(1);

  if (!updated) {
    throw new AuthError("internal_error", "The request was approved but could not be reloaded.");
  }

  const { pin: _pin, ...safeChild } = child;
  return {
    request: {
      ...toParentDto(updated),
      parentName: updated.parentName,
      parentEmail: updated.parentEmail,
      parentUserId: updated.parentUserId,
    },
    child: safeChild,
  };
}

export async function rejectChildAccountRequest(
  requestId: string,
  note: string | undefined,
  context: DeveloperContext,
): Promise<DeveloperChildRequestDto> {
  const [row] = await db
    .select({
      id: childAccountRequests.id,
      status: childAccountRequests.status,
      fullName: childAccountRequests.fullName,
      parentUserId: users.id,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(childAccountRequests.id, requestId))
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Child account request not found.");
  }
  if (row.status !== "pending") {
    invalid("This request has already been reviewed.");
  }

  const now = new Date();
  const reviewNote = note?.trim() || null;
  await db
    .update(childAccountRequests)
    .set({
      status: "rejected",
      reviewNote,
      reviewedBy: context.user.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(childAccountRequests.id, requestId));

  await recordAdminAudit(context, "developer.child_request.reject", "child_account_request", requestId, {
    fullName: row.fullName,
    note: reviewNote,
  });

  await notifyParent(
    row.parentUserId,
    "Child account request needs attention",
    reviewNote
      ? `We could not approve the request for ${row.fullName}: ${reviewNote}`
      : `We could not approve the request for ${row.fullName}. You can submit a new request with updated details.`,
  );

  const [updated] = await db
    .select({
      id: childAccountRequests.id,
      fullName: childAccountRequests.fullName,
      gender: childAccountRequests.gender,
      ageYears: childAccountRequests.ageYears,
      classId: childAccountRequests.classId,
      className: childAccountRequests.className,
      status: childAccountRequests.status,
      reviewNote: childAccountRequests.reviewNote,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
      pinViewedAt: childAccountRequests.pinViewedAt,
      reviewedAt: childAccountRequests.reviewedAt,
      createdAt: childAccountRequests.createdAt,
      parentName: parentProfiles.fullName,
      parentEmail: users.email,
      parentUserId: users.id,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(childAccountRequests.id, requestId))
    .limit(1);

  if (!updated) {
    throw new AuthError("internal_error", "The request was rejected but could not be reloaded.");
  }

  return {
    ...toParentDto(updated),
    parentName: updated.parentName,
    parentEmail: updated.parentEmail,
    parentUserId: updated.parentUserId,
  };
}

/** Reveals the approved request PIN to its own parent only. */
export async function revealChildRequestPin(
  userId: string,
  requestId: string,
): Promise<{ username: string; pin: string }> {
  const [row] = await db
    .select({
      id: childAccountRequests.id,
      status: childAccountRequests.status,
      childUsername: childAccountRequests.childUsername,
      pinCiphertext: childAccountRequests.pinCiphertext,
    })
    .from(childAccountRequests)
    .innerJoin(parentProfiles, eq(parentProfiles.id, childAccountRequests.parentId))
    .where(
      and(
        eq(childAccountRequests.id, requestId),
        eq(parentProfiles.userId, userId),
      ),
    )
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Child account request not found.");
  }
  if (row.status !== "approved" || !row.childUsername) {
    invalid("This request has not been approved yet.");
  }
  if (!row.pinCiphertext) {
    invalid("The PIN is not available here. Use the PIN email we sent, or ask support to reset it.");
  }

  const pin = decryptValue(row.pinCiphertext);
  await db
    .update(childAccountRequests)
    .set({ pinViewedAt: new Date(), updatedAt: new Date() })
    .where(eq(childAccountRequests.id, requestId));

  return { username: row.childUsername, pin };
}
