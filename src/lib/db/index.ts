import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";

import { schema } from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "Missing DATABASE_URL environment variable. Add it to .env before starting the app.",
  );
}

// TiDB Cloud requires TLS. Enforce it here so the connection is secured even
// if the connection string omits an explicit `ssl` parameter.
const pool = mysql.createPool({
  uri: connectionString,
  ssl: { rejectUnauthorized: true },
});

export const db = drizzle(pool, { schema, mode: "default" });

/**
 * Database health-check.
 *
 * Runs a trivial `SELECT 1` against the connected TiDB instance. Used by
 * deployment smoke tests and monitoring to verify the database layer is alive.
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1 AS ok`);
    return true;
  } catch {
    return false;
  }
}
