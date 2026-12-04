import "../lib/db/env";

import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

import { db } from "@/lib/db";

/**
 * Deletes ONLY the test/duplicate account-layer users. Deleting a user
 * cascades through parent_profiles -> children -> child_credentials /
 * parent_consents / child_preferences / sessions / roles / teacher links.
 *
 * Guard rails:
 *  - The real accounts are hard-coded in KEEP_EMAILS and are never touched.
 *  - Targets are matched by explicit email patterns, then the keep guard is
 *    re-checked before anything is deleted.
 *  - Runs inside a transaction; any error rolls everything back.
 */

const KEEP_EMAILS = ["addaifrederick72@gmail.com", "addaef79@gmail.com"] as const;

// addaef72 = suspended duplicate "Dorothy" with 0 children.
const DELETE_PATTERNS = [
  "addaef72@gmail.com",
  "developer-http-test-%",
  "student-test-%",
  "curriculum-service-test-%",
  "visual-qa-%",
] as const;

async function main(): Promise<void> {
  const pool = db.$client.promise();
  const connection = await pool.getConnection();
  try {
    const where = DELETE_PATTERNS.map(() => "email LIKE ?").join(" OR ");
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT id, email, full_name, status FROM users WHERE (${where}) ORDER BY email`,
      [...DELETE_PATTERNS],
    );

    const keepSet = new Set<string>(KEEP_EMAILS);
    const targets = rows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      name: String(row.full_name ?? ""),
      status: String(row.status ?? ""),
    }));

    const unsafe = targets.filter((target) => keepSet.has(target.email));
    if (unsafe.length > 0) {
      throw new Error(`Refusing to continue: matched a KEEP email: ${unsafe.map((u) => u.email).join(", ")}`);
    }

    console.log("\nAccounts selected for deletion:");
    for (const target of targets) {
      console.log(`   - ${target.email}  (${target.name}, ${target.status})`);
    }
    if (targets.length === 0) {
      console.log("   (none — nothing to delete)");
      return;
    }

    await connection.beginTransaction();
    try {
      let deleted = 0;
      for (const target of targets) {
        const [result] = await connection.query<ResultSetHeader>("DELETE FROM `users` WHERE `id` = ?", [target.id]);
        deleted += Number(result.affectedRows ?? 0);
        console.log(`Deleted user ${target.email} (${Number(result.affectedRows ?? 0)} row)`);
      }
      await connection.commit();
      console.log(`\nTotal users deleted: ${deleted}`);
    } catch (error) {
      await connection.rollback();
      throw error;
    }

    const [remaining] = await connection.query<RowDataPacket[]>(
      "SELECT email FROM users WHERE email IN (?, ?) ORDER BY email",
      [...KEEP_EMAILS],
    );
    const remainingEmails = remaining.map((row) => String(row.email));
    const missing = KEEP_EMAILS.filter((email) => !remainingEmails.includes(email));
    if (missing.length > 0) {
      throw new Error(`Keep accounts missing after delete: ${missing.join(", ")}`);
    }
    console.log(`Keep accounts intact: ${remainingEmails.join(", ")}`);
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
