import "../lib/db/env";

import type { ResultSetHeader } from "mysql2/promise";

import { db } from "@/lib/db";

/**
 * Deletes ONLY "safe" test-activity rows: learner progress, quiz attempts,
 * game/XP/badge activity, notifications, audit/login/session logs.
 *
 * It does NOT touch seed/config content (curriculum, lessons, quizzes,
 * questions, game/badge/achievement definitions, AI prompts, roles) and does
 * NOT touch user / parent / child accounts.
 *
 * FK checks are disabled so child rows are removed regardless of order.
 */

const ACTIVITY_TABLES = [
  // learning / assessment activity
  "lesson_progress",
  "learning_progress",
  "quiz_attempts",
  "student_answers",
  "number_activity_progress",
  // gamification activity
  "game_sessions",
  "game_scores",
  "student_achievements",
  "student_badges",
  "student_streaks",
  "xp_transactions",
  "student_levels",
  "certificates",
  "daily_challenge_claims",
  "child_daily_learning_assignments",
  "child_rewards",
  // notifications / audit / consent
  "notifications",
  "student_notifications",
  "audit_logs",
  "client_events",
  "consent_receipts",
  "deletion_completions",
  "rate_limit_buckets",
  // session / auth activity
  "sessions",
  "login_attempts",
  "email_verifications",
  "auth_mfa_challenges",
  "child_sessions",
  "admin_setup_tokens",
] as const;

async function main(): Promise<void> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    let total = 0;
    for (const table of ACTIVITY_TABLES) {
      const [result] = await connection.query<ResultSetHeader>(`DELETE FROM \`${table}\``);
      const affected = Number(result.affectedRows ?? 0);
      total += affected;
      console.log(`Deleted ${String(affected).padStart(6)} row(s) from \`${table}\``);
    }
    console.log(`\nTotal deleted: ${total} row(s)`);
  } finally {
    await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    connection.release();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
