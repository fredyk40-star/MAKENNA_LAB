import "../lib/db/env";

import fs from "node:fs/promises";
import path from "node:path";

import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { dailyLearningActivities } from "@/lib/db/schema";
import { parseDailyLearningCatalogCsv } from "@/lib/daily-learning-catalog";

const BATCH_SIZE = 500;

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    throw new Error("Usage: npm run db:import:daily-learning -- <path-to-csv>");
  }

  const source = await fs.readFile(path.resolve(inputPath), "utf8");
  const parsed = parseDailyLearningCatalogCsv(source);
  if (parsed.errors.length) {
    const firstErrors = parsed.errors.slice(0, 20).map((error) => `row ${error.row}: ${error.message}`);
    throw new Error(`Catalog CSV has ${parsed.errors.length} invalid row(s):\n${firstErrors.join("\n")}`);
  }
  if (!parsed.rows.length) throw new Error("Catalog CSV has no activity rows.");

  let imported = 0;
  for (let offset = 0; offset < parsed.rows.length; offset += BATCH_SIZE) {
    const batch = parsed.rows.slice(offset, offset + BATCH_SIZE);
    await db.insert(dailyLearningActivities).values(
      batch.map((activity) => ({ ...activity, source: "curated", isActive: true })),
    ).onDuplicateKeyUpdate({
      set: {
        world: sql`VALUES(${dailyLearningActivities.world})`,
        title: sql`VALUES(${dailyLearningActivities.title})`,
        description: sql`VALUES(${dailyLearningActivities.description})`,
        href: sql`VALUES(${dailyLearningActivities.href})`,
        minAge: sql`VALUES(${dailyLearningActivities.minAge})`,
        maxAge: sql`VALUES(${dailyLearningActivities.maxAge})`,
        source: "curated",
        isActive: true,
      },
    });
    imported += batch.length;
    console.log(`Imported ${imported} of ${parsed.rows.length} learning activities.`);
  }
}

main()
  .catch((error) => {
    console.error("Daily learning catalog import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$client.end();
  });
