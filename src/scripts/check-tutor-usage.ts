import "../lib/db/env";

import { and, asc, eq, gte, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import { aiConversations, aiMessages, aiTutorSettings, aiUsageLogs, children, users } from "@/lib/db/schema";

/**
 * Tutor usage audit.
 *
 * Counts student tutor messages per child over the hourly / daily windows and
 * flags the student that exhausted the AI tutor quota.
 *
 *   npm run check:tutor-usage
 */

const HOUR_MS = 60 * 60 * 1000;

type TutorUsageRow = {
  conversationId: string;
  childId: string;
  parentUserId: string;
  role: string;
  createdAt: Date;
};

type ChildUsage = {
  childId: string;
  parentUserId: string;
  hourlyUserMessages: number;
  dailyUserMessages: number;
  lastMessageAt: Date | null;
};

async function main(): Promise<void> {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [settings] = await db.select().from(aiTutorSettings).limit(1);
  const hourlyMessageLimit = settings?.hourlyMessageLimit ?? 20;
  const dailyMessageLimit = settings?.dailyMessageLimit ?? 80;
  const dailyTokenLimit = settings?.dailyTokenLimit ?? 120000;

  const rows: TutorUsageRow[] = await db
    .select({
      conversationId: aiMessages.conversationId,
      childId: aiConversations.childId,
      parentUserId: aiConversations.userId,
      role: aiMessages.role,
      createdAt: aiMessages.createdAt,
    })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiMessages.conversationId, aiConversations.id))
    .where(gte(aiMessages.createdAt, dayAgo))
    .orderBy(asc(aiMessages.createdAt));

  const usage = new Map<string, ChildUsage>();
  for (const row of rows) {
    const entry = usage.get(row.childId) ?? {
      childId: row.childId,
      parentUserId: row.parentUserId,
      hourlyUserMessages: 0,
      dailyUserMessages: 0,
      lastMessageAt: null,
    };
    if (row.role === "user") {
      if (now.getTime() - row.createdAt.getTime() < HOUR_MS) {
        entry.hourlyUserMessages += 1;
      }
      entry.dailyUserMessages += 1;
    }
    if (!entry.lastMessageAt || row.createdAt > entry.lastMessageAt) {
      entry.lastMessageAt = row.createdAt;
    }
    usage.set(row.childId, entry);
  }

  const childIds = [...usage.keys()];
  const childRows =
    childIds.length > 0
      ? await db
          .select({
            id: children.id,
            firstName: children.firstName,
            lastName: children.lastName,
            parentId: children.parentId,
          })
          .from(children)
          .where(inArray(children.id, childIds))
      : [];
  const parentIds = [...new Set([...usage.values()].map((entry) => entry.parentUserId))];
  const parentRows =
    parentIds.length > 0
      ? await db.select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, parentIds))
      : [];

  const childrenById = new Map(childRows.map((child) => [child.id, child]));
  const parentsById = new Map(parentRows.map((parent) => [parent.id, parent.fullName]));

  const usageRows = await db
    .select({
      userId: aiUsageLogs.userId,
      inputTokens: aiUsageLogs.inputTokens,
      outputTokens: aiUsageLogs.outputTokens,
    })
    .from(aiUsageLogs)
    .where(and(eq(aiUsageLogs.operation, "student_tutor"), gte(aiUsageLogs.createdAt, dayAgo)));

  const tokensByUser = new Map<string, number>();
  for (const row of usageRows) {
    tokensByUser.set(row.userId, (tokensByUser.get(row.userId) ?? 0) + row.inputTokens + row.outputTokens);
  }

  console.log(
    `Tutor quota: hourly ${hourlyMessageLimit} messages, daily ${dailyMessageLimit} messages, daily token budget ${dailyTokenLimit} tokens.`,
  );
  const flagged: string[] = [];
  const entries = [...usage.values()].sort((a, b) => b.hourlyUserMessages - a.hourlyUserMessages);
  for (const entry of entries) {
    const child = childrenById.get(entry.childId);
    const parentName = entry.parentUserId ? parentsById.get(entry.parentUserId) ?? null : null;
    const overHourly = entry.hourlyUserMessages >= hourlyMessageLimit;
    if (overHourly) {
      flagged.push(entry.childId);
    }
    console.log(
      `${overHourly ? "LIMIT REACHED" : "ok"} | child=${child?.firstName ?? entry.childId} ${child?.lastName ?? ""}`.trim() +
        ` | parent=${parentName ?? "-"} | hourlyUserMessages=${entry.hourlyUserMessages} | dailyUserMessages=${entry.dailyUserMessages} | tokensToday=${tokensByUser.get(entry.parentUserId) ?? 0} | tokenLimit=${dailyTokenLimit}`,
    );
  }

  if (flagged.length > 0) {
    console.log(`\n${flagged.length} student(s) hit the hourly tutor message limit in the last 24h of recorded messages.`);
  } else {
    console.log("\nNo student hit the hourly tutor message limit in the last 24h of recorded messages.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("Tutor usage check failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
