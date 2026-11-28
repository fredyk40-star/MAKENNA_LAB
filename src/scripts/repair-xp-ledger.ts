import "../lib/db/env";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import { repairXpLedger, verifyXpLedger } from "@/services/rewards";

/**
 * XP ledger repair.
 *
 * Re-hashes the append-only XP ledger for one or all children, recomputing
 * previousHash / entryHash / balanceAfter in chronological order. Use after
 * `npm run check:xp-ledger` identifies a broken chain.
 *
 *   npm run repair:xp-ledger                 # repair every child with a broken ledger
 *   npm run repair:xp-ledger <childId>        # repair a single child
 */
async function main(): Promise<void> {
  const targetId = process.argv[2]?.trim();

  const childRows = targetId
    ? await db.select({ id: children.id, firstName: children.firstName, lastName: children.lastName, parentId: children.parentId }).from(children).where(eq(children.id, targetId))
    : await db.select({ id: children.id, firstName: children.firstName, lastName: children.lastName, parentId: children.parentId }).from(children);

  if (childRows.length === 0) {
    console.log(targetId ? `No child found with id ${targetId}.` : "No children found.");
    return;
  }

  let totalRepaired = 0;
  for (const child of childRows) {
    const before = await verifyXpLedger(child.id);
    if (!targetId && before.valid) {
      console.log(`ok | ${child.firstName} ${child.lastName} (${child.id}) — already valid, skipped`);
      continue;
    }
    const { checked, repaired } = await repairXpLedger(child.id);
    const after = await verifyXpLedger(child.id);
    totalRepaired += repaired;
    console.log(
      `${after.valid ? "REPAIRED" : "STILL BROKEN"} | ${child.firstName} ${child.lastName} (${child.id}) | checked=${checked} repaired=${repaired} | validAfter=${after.valid}`,
    );
  }

  console.log(`\nTotal repaired entries: ${totalRepaired}`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("XP ledger repair failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
