import "./env";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import mysql from "mysql2/promise";

/**
 * TiDB-safe Drizzle migration runner.
 *
 * `drizzle-kit migrate` wraps all DDL and the migration-tracking insert in a
 * single transaction. TiDB implicitly commits DDL statements, so that
 * transaction is lost part-way through and the tracking row never lands — the
 * tables get created but every subsequent migrate reports a failure.
 *
 * This runner applies each statement individually (no transaction) and records
 * the migration afterwards, which is safe on TiDB Cloud. Migration hashes and
 * folder timestamps match drizzle-kit's format, so `drizzle-kit` stays in sync.
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL environment variable.");
  }

  const migrationsFolder = path.join(process.cwd(), "drizzle");
  const journalPath = path.join(migrationsFolder, "meta", "_journal.json");
  if (!fs.existsSync(journalPath)) {
    throw new Error(`No migration journal found at ${journalPath}. Run npm run db:generate first.`);
  }

  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries: { tag: string; when: number; breakpoints: boolean }[];
  };

  const connection = await mysql.createConnection({
    uri: connectionString,
    ssl: { rejectUnauthorized: true },
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`__drizzle_migrations\` (
        \`id\` serial PRIMARY KEY,
        \`hash\` text NOT NULL,
        \`created_at\` bigint
      )
    `);

    const [rows] = await connection.query(
      "SELECT `created_at` FROM `__drizzle_migrations` ORDER BY `created_at` DESC LIMIT 1",
    );
    const lastTimestamp = Number((rows as { created_at: number }[])[0]?.created_at ?? 0);

    let applied = 0;
    for (const entry of journal.entries) {
      if (lastTimestamp >= entry.when) {
        console.log(`⏭  ${entry.tag} already applied`);
        continue;
      }

      const sqlPath = path.join(migrationsFolder, `${entry.tag}.sql`);
      if (!fs.existsSync(sqlPath)) {
        throw new Error(`Migration file not found: ${sqlPath}`);
      }

      const sqlText = fs.readFileSync(sqlPath, "utf8");
      const hash = crypto.createHash("sha256").update(sqlText).digest("hex");

      for (const statement of sqlText.split("--> statement-breakpoint")) {
        const trimmed = statement.trim();
        if (trimmed) {
          await connection.query(trimmed);
        }
      }

      await connection.query(
        "INSERT INTO `__drizzle_migrations` (`hash`, `created_at`) VALUES (?, ?)",
        [hash, entry.when],
      );
      console.log(`✅ ${entry.tag} applied`);
      applied++;
    }

    console.log(applied === 0 ? "No pending migrations." : `Applied ${applied} migration(s).`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
