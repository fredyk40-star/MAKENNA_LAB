import "../lib/db/env";

import type { RowDataPacket } from "mysql2/promise";

import { db } from "@/lib/db";

/**
 * READ-ONLY: prints an exact row count for every table in the database,
 * grouped by domain, so test data can be reviewed before any deletion.
 *
 * This script never writes, deletes, or alters anything.
 */

const DOMAIN_BY_PREFIX: Array<{ domain: string; tables: string[] }> = [
  {
    domain: "AI",
    tables: [
      "ai_generation_jobs",
      "ai_generated_content",
      "ai_prompts",
      "ai_model_configs",
      "ai_conversations",
      "ai_messages",
      "ai_usage_logs",
      "ai_safety_events",
      "ai_tutor_settings",
    ],
  },
  {
    domain: "Assessment",
    tables: ["quizzes", "questions", "question_options", "question_matches", "quiz_attempts", "student_answers"],
  },
  {
    domain: "Learning",
    tables: [
      "lessons",
      "lesson_sections",
      "lesson_resources",
      "lesson_exercises",
      "lesson_objectives",
      "lesson_classes",
      "lesson_curriculum_map",
      "lesson_curriculum_mappings",
      "lesson_progress",
      "lesson_reviews",
    ],
  },
  {
    domain: "Gamification",
    tables: [
      "games",
      "game_scores",
      "game_sessions",
      "achievements",
      "student_achievements",
      "badges",
      "student_badges",
      "reward_rules",
      "student_streaks",
      "xp_transactions",
      "student_levels",
      "certificates",
      "certificate_templates",
      "daily_challenges",
      "daily_challenge_claims",
      "daily_learning_activities",
      "child_daily_learning_assignments",
    ],
  },
  {
    domain: "Curriculum",
    tables: [
      "curricula",
      "curriculum_imports",
      "education_levels",
      "classes",
      "age_groups",
      "subjects",
      "curriculum_subjects",
      "strands",
      "sub_strands",
      "content_standards",
      "curriculum_indicators",
      "learning_objectives",
    ],
  },
  {
    domain: "Identity / access",
    tables: ["users", "roles", "user_roles", "sessions", "email_verifications", "password_resets", "login_attempts", "admin_permissions"],
  },
  {
    domain: "Parent / child",
    tables: [
      "parent_profiles",
      "children",
      "child_account_requests",
      "child_credentials",
      "child_sessions",
      "parent_consents",
      "child_preferences",
      "child_settings",
    ],
  },
  {
    domain: "Administration",
    tables: [
      "announcements",
      "audit_logs",
      "client_events",
      "consent_receipts",
      "data_deletion_requests",
      "deletion_completions",
      "feature_flags",
      "notifications",
      "student_notifications",
      "push_subscriptions",
      "rate_limit_buckets",
      "system_settings",
    ],
  },
  {
    domain: "Developer",
    tables: [
      "admin_setup_tokens",
      "auth_mfa_challenges",
      "permission_definitions",
      "resource_assets",
      "role_permissions",
      "super_admin_mfa",
    ],
  },
  {
    domain: "School",
    tables: ["class_assignments", "teacher_class_links"],
  },
  {
    domain: "Alphabet / numbers",
    tables: ["number_activity_progress"],
  },
];

const KNOWN_TABLES = new Set(DOMAIN_BY_PREFIX.flatMap((entry) => entry.tables));

async function main(): Promise<void> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    const [tableRows] = await connection.query<RowDataPacket[]>(
      `SELECT TABLE_NAME AS tableName
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_TYPE = 'BASE TABLE'
        ORDER BY TABLE_NAME`,
    );
    const existing = tableRows.map((row) => String(row.tableName));

    const counts = new Map<string, number>();
    for (const table of existing) {
      const [rows] = await connection.query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM \`${table}\``);
      counts.set(table, Number(rows[0]?.c ?? 0));
    }

    const total = [...counts.values()].reduce((sum, value) => sum + value, 0);

    console.log("\n=== ROW COUNTS BY DOMAIN (read-only) ===\n");
    for (const { domain, tables } of DOMAIN_BY_PREFIX) {
      console.log(`-- ${domain} --`);
      let domainTotal = 0;
      for (const table of tables) {
        if (!existing.includes(table)) continue;
        const count = counts.get(table) ?? 0;
        domainTotal += count;
        console.log(`   ${table.padEnd(34)} ${String(count).padStart(8)}`);
      }
      console.log(`   ${"".padEnd(34)} ${String(domainTotal).padStart(8)}\n`);
    }

    const unmapped = existing.filter((table) => !KNOWN_TABLES.has(table));
    if (unmapped.length > 0) {
      console.log("-- Other / unmapped --");
      for (const table of unmapped) {
        console.log(`   ${table.padEnd(34)} ${String(counts.get(table) ?? 0).padStart(8)}`);
      }
      console.log("");
    }

    console.log(`TOTAL ROWS ACROSS ALL TABLES: ${total}\n`);
  } finally {
    connection.release();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
