import "./env";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import mysql from "mysql2/promise";

type SqlConnection = mysql.Connection;
type MigrationEntry = {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
};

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

async function hasColumn(connection: SqlConnection, table: string, column: string): Promise<boolean> {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [table, column],
  );
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * TiDB implicitly commits DDL, so a partially applied migration must be safe to
 * repeat. TiDB accepts IF NOT EXISTS for tables and columns, but not for
 * standalone indexes or foreign keys; those are checked against
 * information_schema before being issued.
 */
async function applyStatement(connection: SqlConnection, statement: string): Promise<void> {
  let sql = statement.trim();
  if (!sql) return;

  const createTable = /^CREATE TABLE\s+`([^`]+)`/i.exec(sql);
  if (createTable && !/^CREATE TABLE\s+IF NOT EXISTS/i.test(sql)) {
    sql = sql.replace(/^CREATE TABLE\s+/i, "CREATE TABLE IF NOT EXISTS ");
  }

  const addColumn = /^ALTER TABLE\s+`([^`]+)`\s+ADD\s+(?:COLUMN\s+)?`([^`]+)`/i.exec(sql);
  if (addColumn && !/\bADD\s+(?:COLUMN\s+)?IF NOT EXISTS\b/i.test(sql)) {
    const [, table, column] = addColumn;
    if (await hasColumn(connection, table!, column!)) {
      console.log(`  ↷ skipping existing column ${table}.${column}`);
      return;
    }
    sql = sql.replace(/^ALTER TABLE\s+`[^`]+`\s+ADD\s+/i, (prefix) =>
      /COLUMN\s+$/i.test(prefix) ? `${prefix}IF NOT EXISTS ` : `${prefix}COLUMN IF NOT EXISTS `,
    );
  }

  const standaloneIndex = /^CREATE\s+(UNIQUE\s+)?INDEX\s+`([^`]+)`\s+ON\s+`([^`]+)`/i.exec(sql);
  if (standaloneIndex) {
    const [, , index, table] = standaloneIndex;
    if (await hasIndex(connection, table!, index!)) {
      console.log(`  ↷ skipping existing index ${index}`);
      return;
    }
  }

  const alterIndex = /^ALTER TABLE\s+`([^`]+)`\s+ADD\s+(UNIQUE\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?`([^`]+)`/i.exec(sql);
  if (alterIndex) {
    const [, table, , index] = alterIndex;
    if (await hasIndex(connection, table!, index!)) {
      console.log(`  ↷ skipping existing index ${index}`);
      return;
    }
    sql = sql.replace(/(\bADD\s+(?:UNIQUE\s+)?INDEX\s+)IF NOT EXISTS\s+/i, "$1");
  }

  const foreignKey = /^ALTER TABLE\s+`([^`]+)`\s+ADD\s+CONSTRAINT\s+`([^`]+)`\s+FOREIGN KEY/i.exec(sql);
  if (foreignKey) {
    const [, table, constraint] = foreignKey;
    if (await hasForeignKey(connection, table!, constraint!)) {
      console.log(`  ↷ skipping existing constraint ${constraint}`);
      return;
    }
    sql = sql.replace(/(\bFOREIGN KEY\s+)IF NOT EXISTS\s*/i, "$1");
  }

  await connection.query(sql);
}

function sha256(sqlText: string): string {
  return crypto.createHash("sha256").update(sqlText).digest("hex");
}

/**
 * TiDB-safe Drizzle migration runner.
 *
 * `drizzle-kit migrate` wraps all DDL and the migration-tracking insert in a
 * single transaction. TiDB implicitly commits DDL statements, so that
 * transaction is lost part-way through and the tracking row never lands. This
 * runner applies each statement individually, verifies the SQL hash of every
 * recorded migration, and orders by journal index rather than by timestamp.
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
    entries: MigrationEntry[];
  };
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);
  entries.forEach((entry, index) => {
    if (entry.idx !== index) {
      throw new Error(`Migration journal indexes must be sequential (expected ${index}, got ${entry.idx}).`);
    }
    if (index > 0 && entry.when <= entries[index - 1]!.when) {
      throw new Error(
        `Migration ${entry.tag} has a non-monotonic timestamp. Fix drizzle/meta/_journal.json before migrating.`,
      );
    }
  });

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

    const [rows] = (await connection.query(
      "SELECT `hash`, `created_at` FROM `__drizzle_migrations`",
    )) as unknown as [{ hash: string; created_at: number }[], unknown];
    const appliedHashes = new Set(rows.map((row) => row.hash));
    const appliedTimestamps = new Set(rows.map((row) => Number(row.created_at)));

    let applied = 0;
    for (const entry of entries) {
      const sqlPath = path.join(migrationsFolder, `${entry.tag}.sql`);
      if (!fs.existsSync(sqlPath)) {
        throw new Error(`Migration file not found: ${sqlPath}`);
      }

      const sqlText = fs.readFileSync(sqlPath, "utf8");
      const hash = sha256(sqlText);

      if (appliedHashes.has(hash)) {
        console.log(`⏭  ${entry.tag} already applied`);
        continue;
      }
      if (appliedTimestamps.has(entry.when)) {
        console.warn(
          `⚠  Migration ${entry.tag} is recorded with a different SQL hash; skipping (assumed already applied). ` +
            "If this is wrong, repair the __drizzle_migrations tracking table deliberately.",
        );
        continue;
      }

      for (const statement of sqlText.split("--> statement-breakpoint")) {
        await applyStatement(connection, statement);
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
