import "../lib/db/env";

import { desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { aiGeneratedContent } from "@/lib/db/schema";

async function main() {
  const [row] = await db.select().from(aiGeneratedContent).orderBy(desc(aiGeneratedContent.createdAt)).limit(1);
  console.log(JSON.stringify(row, null, 2));
  process.exit(0);
}
void main();
