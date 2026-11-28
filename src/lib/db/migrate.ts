import "./env";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import mysql from "mysql2/promise";

type SqlConnection = mysql.Connection;

async function hasIndex(connection: SqlConnection, table: string, index: string): Promise<boolean> {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    [table, index],
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function hasForeignKey(connection: SqlConnection, table: string, constraint: string): Promise<boolean> {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?
     LIMIT 1`,
    [table, constraint],
  );
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * TiDB accepts IF NOT EXISTS for columns and tables, but not for indexes or
 * foreign keys. Normalise those statements here so a partially applied DDL
 * run can be repeated safely.
 */
async function applyStatement(connection: SqlConnection, statement: string): Promise<void> {
  const indexMatch = statement.match(
    /^ALTER TABLE\s+`([^`]+)`\s+ADD\s+(?:UNIQUE\s+)?INDEX\s+IF NOT EXISTS\s+`([^`]+)`/i,
  );
  if (indexMatch) {
    const [, table, index] = indexMatch;
    if (await hasIndex(connection, table!, index!)) {
      console.log(`  ↷ skipping existing index ${index}`);
      return;
    }
    await connection.query(statement.replace(/(\bADD\s+(?:UNIQUE\s+)?INDEX\s+)IF NOT EXISTS\s+/i, "$1"));
    return;
  }

  const foreignKeyMatch = statement.match(
    /^ALTER TABLE\s+`([^`]+)`\s+ADD\s+CONSTRAINT\s+`([^`]+)`\s+FOREIGN KEY\s+IF NOT EXISTS/i,
  );
  if (foreignKeyMatch) {
    const [, table, constraint] = foreignKeyMatch;
    if (await hasForeignKey(connection, table!, constraint!)) {
      console.log(`  ↷ skipping existing constraint ${constraint}`);
      return;
    }
    await connection.query(statement.replace(/(\bFOREIGN KEY\s+)IF NOT EXISTS\s*/i, "$1"));
    return;
  }

  await connection.query(statement);
}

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
          await applyStatement(connection, trimmed);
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
