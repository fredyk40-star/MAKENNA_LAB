import "../lib/db/env";

import { desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { aiGenerationJobs } from "@/lib/db/schema";

async function main() {
  const jobs = await db.select().from(aiGenerationJobs).orderBy(desc(aiGenerationJobs.createdAt)).limit(12);
  for (const j of jobs) {
    console.log("=====", j.id, j.status, j.jobType);
    console.log("error:", j.errorDetails);
    console.log("payload:", JSON.stringify(j.payload).slice(0, 1500));
  }
  process.exit(0);
}
void main();
