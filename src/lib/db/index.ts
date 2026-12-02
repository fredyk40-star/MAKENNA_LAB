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

/**
 * Keep a single connection pool per process.
 *
 * Next.js re-evaluates server modules during development (hot reload) and can
 * instantiate them from more than one route bundle. Without this cache every
 * evaluation creates a new pool and the old pools are never closed, so TiDB
 * eventually refuses new connections and every query fails with "Failed query"
 * until the dev server is restarted.
 */
const globalForDb = globalThis as typeof globalThis & {
  __makennaMysqlPool?: ReturnType<typeof mysql.createPool>;
};

const pool =
  globalForDb.__makennaMysqlPool ??
  mysql.createPool({
    uri: connectionString,
    // TiDB Cloud requires TLS. Enforce it here so the connection is secured
    // even if the connection string omits an explicit `ssl` parameter.
    ssl: { rejectUnauthorized: true },
    connectionLimit: 5,
    maxIdle: 5,
    // Release idle sockets before the server does, so a connection the server
    // has already dropped is never handed to the next query.
    idleTimeout: 60_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    connectTimeout: 10_000,
  });

globalForDb.__makennaMysqlPool = pool;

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
