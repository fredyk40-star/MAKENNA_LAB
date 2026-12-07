import "../lib/db/env";

import { desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { aiModelConfigs, aiPrompts } from "@/lib/db/schema";
import { resolveAiProvider, resolveAiModelName } from "@/services/ai-provider";

async function main() {
  const models = await db.select().from(aiModelConfigs).orderBy(desc(aiModelConfigs.isActive)).limit(10);
  for (const m of models) console.log(m.provider, m.modelName, "active=" + m.isActive);
  const prompts = await db.select({ code: aiPrompts.generatorKey, version: aiPrompts.version, active: aiPrompts.isActive }).from(aiPrompts).limit(30);
  console.log("prompts", prompts);
  console.log("provider", resolveAiProvider(), "model", resolveAiModelName());
  process.exit(0);
}
void main();
