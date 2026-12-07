import "../lib/db/env";

import { desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { aiGenerationJobs, aiGeneratedContent, aiSafetyEvents } from "@/lib/db/schema";

async function main() {
  const jobs = await db.select().from(aiGenerationJobs).orderBy(desc(aiGenerationJobs.createdAt)).limit(10);
  console.log("JOBS");
  for (const j of jobs) console.log(j.id.slice(0,8), j.jobType, j.status, String(j.errorDetails ?? "").slice(0, 200));
  const content = await db.select().from(aiGeneratedContent).orderBy(desc(aiGeneratedContent.createdAt)).limit(10);
  console.log("CONTENT", content.length);
  const events = await db.select().from(aiSafetyEvents).orderBy(desc(aiSafetyEvents.createdAt)).limit(10);
  console.log("EVENTS", events.length);
  for (const e of events) console.log(e.id.slice(0,8), e.eventType, e.severity, e.resolved);
  process.exit(0);
}
void main();
