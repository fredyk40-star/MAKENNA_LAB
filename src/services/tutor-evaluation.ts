import "server-only";

import { and, desc, eq, gte, sql } from "drizzle-orm";

import { evaluateTutorReply, summarizeTutorEvaluations, type TutorEvaluationCheckId } from "@/lib/ai/tutor-evaluation";
import { tutorAgeBand, type TutorAgeBand } from "@/lib/ai/tutor-persona";
import { db } from "@/lib/db";
import { aiConversations, aiMessages, aiUsageLogs, children } from "@/lib/db/schema";
import {
  isAiConfigured,
  resolveAiModelName,
  resolveAiProvider,
  resolveMakennaBackendProvider,
} from "@/services/ai-provider";

/**
 * Phase 6 — evaluation and visibility for Makenna AI.
 *
 * Stored tutor replies are re-scored with the pure evaluator on read, so no
 * migration or background job is required. Token and provider telemetry comes
 * from the existing ai_usage_logs table.
 */

const WINDOW_DAYS = 14;
const MAX_REPLIES = 2000;

export type TutorEvaluationReport = {
  windowDays: number;
  generatedAt: string;
  providerStatus: {
    provider: string;
    backendProvider: string;
    modelName: string;
    configured: boolean;
  };
  totals: {
    replies: number;
    conversations: number;
    safetyBlocked: number;
    safetyBlockRate: number;
    averageScore: number;
    excellent: number;
    good: number;
    needsAttention: number;
  };
  checks: Array<{ id: TutorEvaluationCheckId; label: string; passed: number; total: number; passRate: number }>;
  byIntent: Array<{ intent: string; replies: number; averageScore: number; needsAttention: number }>;
  byAgeBand: Array<{ ageBand: TutorAgeBand; replies: number; averageScore: number; needsAttention: number }>;
  daily: Array<{ date: string; label: string; replies: number; averageScore: number; needsAttention: number }>;
  providers: Array<{
    modelName: string;
    calls: number;
    successRate: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  }>;
  recentNeedsAttention: Array<{
    messageId: string;
    conversationId: string;
    createdAt: string;
    intent: string;
    score: number;
    verdict: string;
    excerpt: string;
  }>;
};

type StoredSource = { id?: unknown };

function sourceIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const id = (item as StoredSource).id;
      return typeof id === "string" && id.trim() ? id : null;
    })
    .filter((id): id is string => Boolean(id));
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateLabel(key: string): string {
  const date = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return key;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function excerpt(text: string, maxLength = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
}

function rate(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export async function getTutorEvaluationReport(): Promise<TutorEvaluationReport> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (WINDOW_DAYS - 1));

  const [rows, providerRows] = await Promise.all([
    db
      .select({
        id: aiMessages.id,
        conversationId: aiMessages.conversationId,
        content: aiMessages.content,
        intent: aiMessages.intent,
        safetyStatus: aiMessages.safetyStatus,
        sources: aiMessages.sources,
        createdAt: aiMessages.createdAt,
        ageYears: children.ageYears,
      })
      .from(aiMessages)
      .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
      .innerJoin(children, eq(children.id, aiConversations.childId))
      .where(and(eq(aiMessages.role, "assistant"), gte(aiMessages.createdAt, since)))
      .orderBy(desc(aiMessages.createdAt))
      .limit(MAX_REPLIES),
    db
      .select({
        modelName: aiUsageLogs.modelName,
        calls: sql<number>`count(*)`,
        successCalls: sql<number>`sum(case when ${aiUsageLogs.success} = 1 then 1 else 0 end)`,
        inputTokens: sql<number>`coalesce(sum(${aiUsageLogs.inputTokens}), 0)`,
        outputTokens: sql<number>`coalesce(sum(${aiUsageLogs.outputTokens}), 0)`,
        totalTokens: sql<number>`coalesce(sum(${aiUsageLogs.inputTokens} + ${aiUsageLogs.outputTokens}), 0)`,
      })
      .from(aiUsageLogs)
      .where(and(eq(aiUsageLogs.operation, "student_tutor"), gte(aiUsageLogs.createdAt, since)))
      .groupBy(aiUsageLogs.modelName)
      .orderBy(desc(sql`count(*)`))
      .limit(10),
  ]);

  const evaluations: Array<{
    row: (typeof rows)[number];
    ageBand: TutorAgeBand;
    intent: string;
    evaluation: ReturnType<typeof evaluateTutorReply>;
  }> = [];

  for (const row of rows) {
    const ageBand = tutorAgeBand(row.ageYears);
    const intent = row.intent?.trim() || "unknown";
    const evaluation = evaluateTutorReply({
      intent,
      ageBand,
      answer: row.content,
      sourcesUsed: sourceIds(row.sources),
      safetyStatus: row.safetyStatus,
    });
    evaluations.push({ row, ageBand, intent, evaluation });
  }

  const summary = summarizeTutorEvaluations(evaluations.map((item) => item.evaluation));
  const conversationIds = new Set(rows.map((row) => row.conversationId));
  const safetyBlocked = evaluations.filter((item) => item.row.safetyStatus === "blocked").length;

  const byIntent = new Map<string, { replies: number; scoreTotal: number; needsAttention: number }>();
  const byAgeBand = new Map<TutorAgeBand, { replies: number; scoreTotal: number; needsAttention: number }>();
  const byDay = new Map<string, { replies: number; scoreTotal: number; needsAttention: number }>();

  for (const item of evaluations) {
    const intent = byIntent.get(item.intent) ?? { replies: 0, scoreTotal: 0, needsAttention: 0 };
    intent.replies += 1;
    intent.scoreTotal += item.evaluation.score;
    if (item.evaluation.verdict === "needs_attention") intent.needsAttention += 1;
    byIntent.set(item.intent, intent);

    const band = byAgeBand.get(item.ageBand) ?? { replies: 0, scoreTotal: 0, needsAttention: 0 };
    band.replies += 1;
    band.scoreTotal += item.evaluation.score;
    if (item.evaluation.verdict === "needs_attention") band.needsAttention += 1;
    byAgeBand.set(item.ageBand, band);

    const day = dateKey(item.row.createdAt);
    const bucket = byDay.get(day) ?? { replies: 0, scoreTotal: 0, needsAttention: 0 };
    bucket.replies += 1;
    bucket.scoreTotal += item.evaluation.score;
    if (item.evaluation.verdict === "needs_attention") bucket.needsAttention += 1;
    byDay.set(day, bucket);
  }

  const dayKeys: string[] = [];
  for (let index = 0; index < WINDOW_DAYS; index += 1) {
    const day = new Date(since);
    day.setUTCDate(since.getUTCDate() + index);
    dayKeys.push(dateKey(day));
  }

  const recentNeedsAttention = evaluations
    .filter((item) => item.evaluation.verdict === "needs_attention")
    .sort((a, b) => a.evaluation.score - b.evaluation.score)
    .slice(0, 8)
    .map((item) => ({
      messageId: item.row.id,
      conversationId: item.row.conversationId,
      createdAt: item.row.createdAt.toISOString(),
      intent: item.intent,
      score: item.evaluation.score,
      verdict: item.evaluation.verdict,
      excerpt: excerpt(item.row.content),
    }));

  const provider = resolveAiProvider();

  return {
    windowDays: WINDOW_DAYS,
    generatedAt: new Date().toISOString(),
    providerStatus: {
      provider,
      backendProvider: resolveMakennaBackendProvider(),
      modelName: resolveAiModelName(),
      configured: isAiConfigured(),
    },
    totals: {
      replies: rows.length,
      conversations: conversationIds.size,
      safetyBlocked,
      safetyBlockRate: rate(safetyBlocked, rows.length),
      averageScore: summary.averageScore,
      excellent: summary.excellent,
      good: summary.good,
      needsAttention: summary.needsAttention,
    },
    checks: summary.checks,
    byIntent: [...byIntent.entries()]
      .map(([intent, value]) => ({
        intent,
        replies: value.replies,
        averageScore: value.replies > 0 ? Math.round(value.scoreTotal / value.replies) : 0,
        needsAttention: value.needsAttention,
      }))
      .sort((a, b) => b.replies - a.replies),
    byAgeBand: (["5-7", "8-11", "12-15"] as const)
      .filter((band) => byAgeBand.has(band))
      .map((band) => {
        const value = byAgeBand.get(band)!;
        return {
          ageBand: band,
          replies: value.replies,
          averageScore: value.replies > 0 ? Math.round(value.scoreTotal / value.replies) : 0,
          needsAttention: value.needsAttention,
        };
      }),
    daily: dayKeys.map((date) => {
      const value = byDay.get(date);
      return {
        date,
        label: dateLabel(date),
        replies: value?.replies ?? 0,
        averageScore: value && value.replies > 0 ? Math.round(value.scoreTotal / value.replies) : 0,
        needsAttention: value?.needsAttention ?? 0,
      };
    }),
    providers: providerRows.map((row) => {
      const calls = Number(row.calls ?? 0);
      const successCalls = Number(row.successCalls ?? 0);
      return {
        modelName: row.modelName,
        calls,
        successRate: rate(successCalls, calls),
        inputTokens: Number(row.inputTokens ?? 0),
        outputTokens: Number(row.outputTokens ?? 0),
        totalTokens: Number(row.totalTokens ?? 0),
      };
    }),
    recentNeedsAttention,
  };
}
