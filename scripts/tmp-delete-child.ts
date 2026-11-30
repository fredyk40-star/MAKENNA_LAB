import "../src/lib/db/env";
import mysql from "mysql2/promise";

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);
  const [rows] = await conn.execute(
    "SELECT c.id, c.first_name, c.last_name, cc.username, c.status FROM children c JOIN child_credentials cc ON cc.child_id = c.id WHERE cc.username = ?",
    ["@kid-061573"],
  );
  console.log("Found:", JSON.stringify(rows, null, 2));
  await conn.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
