import "./src/lib/db/env";
import { db } from "./src/lib/db";

async function main() {
  const pool = (db as any).$client.promise();
  const conn = await pool.getConnection();
  try {
    const ids = ["children.id","users.id","parent_profiles.id"];
    for (const target of ids) {
      const [table, col] = target.split(".");
      const [rows] = await conn.query(`
        SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND REFERENCED_TABLE_NAME = ?
          AND REFERENCED_COLUMN_NAME = ?
        ORDER BY TABLE_NAME, COLUMN_NAME
      `, [table, col]);
      console.log("=== FK refs to "+target+" ===");
      console.table(rows);
    }
  } finally { conn.release(); }
  process.exit(0);
}
main().catch(e=>{ console.error(e); process.exit(1); });
