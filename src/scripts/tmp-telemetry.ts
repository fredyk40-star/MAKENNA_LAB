import "../lib/db/env";

import { desc, like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import { clientEvents } from "@/lib/db/schema";

async function main() {
  const rows = await db
    .select()
    .from(clientEvents)
    .where(or(like(clientEvents.pageUrl, "%ai-review%"), like(clientEvents.pageUrl, "%ai-studio%"), like(clientEvents.pageUrl, "%ai_evaluation%"), like(clientEvents.pageUrl, "%ai-evaluation%")))
    .orderBy(desc(clientEvents.createdAt))
    .limit(50);
  console.log("AI-related client events:", rows.length);
  for (const row of rows) console.log(row.createdAt, row.kind, row.message, row.pageUrl, row.source);
  const all = await db.select().from(clientEvents).orderBy(desc(clientEvents.createdAt)).limit(10);
  console.log("Latest 10 events:");
  for (const row of all) console.log(row.createdAt, row.kind, String(row.message).slice(0, 160), row.pageUrl);
  process.exit(0);
}
void main();
