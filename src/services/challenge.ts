import "server-only";

import { and, asc, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { childPreferences, children, xpTransactions } from "@/lib/db/schema";

/**
 * Opt-in weekly challenge.
 *
 * Participation is a parent decision stored as a child preference. Only first
 * name, avatar and XP earned in the last seven days are exposed, and only to
 * signed-in learners in the same age band. No usernames, classes, scores or
 * free-text answers leave the service.
 */

export type WeeklyChallengeLeader = {
  firstName: string;
  avatarId: string;
  weeklyXp: number;
  isMe: boolean;
  rank: number;
};

export type WeeklyChallengeData = {
  optIn: boolean;
  ageGroupCode: string;
  weeklyXp: number;
  rank: number | null;
  participants: number;
  leaders: WeeklyChallengeLeader[];
};

export async function getWeeklyChallenge(childId: string): Promise<WeeklyChallengeData> {
  const [child] = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      avatarId: children.avatarId,
      ageGroupCode: children.ageGroupCode,
      status: children.status,
    })
    .from(children)
    .where(eq(children.id, childId))
    .limit(1);

  if (!child || child.status !== "active") {
    return { optIn: false, ageGroupCode: "", weeklyXp: 0, rank: null, participants: 0, leaders: [] };
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [own] = await db
    .select({ weeklyXp: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)` })
    .from(xpTransactions)
    .where(and(eq(xpTransactions.childId, childId), gte(xpTransactions.createdAt, since)));

  const [preference] = await db
    .select({ value: childPreferences.value })
    .from(childPreferences)
    .where(
      and(
        eq(childPreferences.childId, childId),
        eq(childPreferences.key, "leaderboard_opt_in"),
      ),
    )
    .limit(1);

  const weeklyXp = Number(own?.weeklyXp ?? 0);
  const optIn = preference?.value === "true";
  if (!optIn) {
    return {
      optIn: false,
      ageGroupCode: child.ageGroupCode,
      weeklyXp,
      rank: null,
      participants: 0,
      leaders: [],
    };
  }

  const rows = await db
    .select({
      childId: children.id,
      firstName: children.firstName,
      avatarId: children.avatarId,
      weeklyXp: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)`,
    })
    .from(children)
    .innerJoin(
      childPreferences,
      and(
        eq(childPreferences.childId, children.id),
        eq(childPreferences.key, "leaderboard_opt_in"),
        eq(childPreferences.value, "true"),
      ),
    )
    .leftJoin(
      xpTransactions,
      and(eq(xpTransactions.childId, children.id), gte(xpTransactions.createdAt, since)),
    )
    .where(and(eq(children.ageGroupCode, child.ageGroupCode), eq(children.status, "active")))
    .groupBy(children.id, children.firstName, children.avatarId)
    .orderBy(desc(sql`coalesce(sum(${xpTransactions.amount}), 0)`), asc(children.firstName));

  const ranked = rows.map((row) => ({ ...row, weeklyXp: Number(row.weeklyXp ?? 0) }));

  // Competition ranking: ties share rank (1,2,2,4...).
  let currentRank = 1;
  const rankedLeaders = ranked.map((row, index) => {
    if (index > 0 && row.weeklyXp !== ranked[index - 1]!.weeklyXp) currentRank = index + 1;
    return { ...row, rank: currentRank };
  });

  const meRow = rankedLeaders.find((row) => row.childId === childId);
  const leaders = rankedLeaders.slice(0, 5).map((row) => ({
    firstName: row.firstName,
    avatarId: row.avatarId,
    weeklyXp: row.weeklyXp,
    isMe: row.childId === childId,
    rank: row.rank,
  }));

  // Show the learner's own row even when outside the top 5.
  if (meRow && !leaders.some((row) => row.isMe)) {
    leaders.push({
      firstName: meRow.firstName,
      avatarId: meRow.avatarId,
      weeklyXp: meRow.weeklyXp,
      isMe: true,
      rank: meRow.rank,
    });
  }

  return {
    optIn: true,
    ageGroupCode: child.ageGroupCode,
    weeklyXp,
    rank: meRow?.rank ?? null,
    participants: rankedLeaders.length,
    leaders,
  };
}
