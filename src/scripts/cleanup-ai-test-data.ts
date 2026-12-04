import "../lib/db/env";

import type { ResultSetHeader } from "mysql2/promise";

import { db } from "@/lib/db";

/**
 * Cleanup of AI-domain test data: deletes generated content, conversations,
 * messages, usage logs and safety events. Runs with FK checks disabled and in
 * FK-safe order (children before parents).
 */

const STATEMENTS: Array<{ table: string; order: number }> = [
  { table: "ai_messages", order: 1 },
  { table: "ai_conversations", order: 2 },
  { table: "ai_generated_content", order: 3 },
  { table: "ai_usage_logs", order: 4 },
  { table: "ai_safety_events", order: 5 },
  { table: "ai_generation_jobs", order: 6 },
];

async function main(): Promise<void> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    const sorted = [...STATEMENTS].sort((a, b) => a.order - b.order);
    for (const { table } of sorted) {
      const [result] = await connection.query<ResultSetHeader>(`DELETE FROM \`${table}\``);
      const affected = Number(result.affectedRows ?? 0);
      console.log(`Deleted ${affected} row(s) from \`${table}\``);
    }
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
