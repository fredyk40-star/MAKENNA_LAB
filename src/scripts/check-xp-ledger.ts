import "../lib/db/env";

import { createHash } from "node:crypto";

import { eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import { children, users, xpTransactions } from "@/lib/db/schema";

/**
 * XP ledger audit.
 *
 * Walks every child's append-only XP ledger and reports any chain break
 * (hash mismatch, previous-hash mismatch, or balance drift) so the affected
 * student can be identified.
 *
 *   npm run check:xp-ledger
 */

function utcSecond(date: Date): string {
  return date.toISOString().slice(0, 19) + "Z";
}

function hashEntry(input: {
  previousHash: string;
  childId: string;
  amount: number;
  reason: string;
  referenceType: string;
  referenceId: string;
  referenceKey: string;
  createdAt: string;
}): string {
  const canonical = [
    input.previousHash,
    input.childId,
    String(input.amount),
    input.reason,
    input.referenceType,
    input.referenceId,
    input.referenceKey,
    input.createdAt,
  ].join("|");
  return createHash("sha256").update(canonical).digest("hex");
}

type FailureReason = "previous_hash_mismatch" | "entry_hash_mismatch" | "balance_drift" | "unknown";

async function main(): Promise<void> {
  const childRows = await db
    .select({ id: children.id, firstName: children.firstName, lastName: children.lastName, parentId: children.parentId })
    .from(children);

  const parentIds = [...new Set(childRows.map((c) => c.parentId).filter(Boolean))] as string[];
  const parentRows =
    parentIds.length > 0
      ? await db.select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, parentIds))
      : [];
  const parentsById = new Map(parentRows.map((p) => [p.id, p.fullName]));

  let brokenCount = 0;
  let checkedChildren = 0;
  for (const child of childRows) {
    const rows = await db
      .select()
      .from(xpTransactions)
      .where(eq(xpTransactions.childId, child.id))
      .orderBy(xpTransactions.createdAt, xpTransactions.id);

    if (rows.length === 0) continue;
    checkedChildren += 1;

    let previousHash = "0".repeat(64);
    let previousBalance = 0;
    let checked = 0;
    let brokenAt: string | null = null;
    let reason: FailureReason | null = null;

    for (const row of rows) {
      if (!row.entryHash || !row.previousHash || !row.referenceKey) {
        // Pre-Phase-11 baseline row.
        previousBalance = row.balanceAfter ?? row.amount;
        continue;
      }
      const expected = hashEntry({
        previousHash,
        childId: row.childId,
        amount: row.amount,
        reason: row.reason,
        referenceType: row.referenceType ?? "",
        referenceId: row.referenceId ?? "",
        referenceKey: row.referenceKey,
        createdAt: utcSecond(row.createdAt),
      });
      if (row.previousHash !== previousHash) {
        brokenAt = row.id;
        reason = "previous_hash_mismatch";
        break;
      }
      if (row.entryHash !== expected) {
        brokenAt = row.id;
        reason = "entry_hash_mismatch";
        break;
      }
      if (row.balanceAfter !== previousBalance + row.amount) {
        brokenAt = row.id;
        reason = "balance_drift";
        break;
      }
      previousHash = row.entryHash;
      previousBalance = row.balanceAfter ?? previousBalance + row.amount;
      checked += 1;
    }

    const parentName = child.parentId ? parentsById.get(child.parentId) ?? "-" : "-";
    if (brokenAt) {
      brokenCount += 1;
      console.log(
        `BROKEN | child=${child.firstName} ${child.lastName} (${child.id}) | parent=${parentName} | brokenAt=${brokenAt} | reason=${reason} | checkedBeforeBreak=${checked} | totalRows=${rows.length}`,
      );
    } else {
      console.log(
        `ok | child=${child.firstName} ${child.lastName} (${child.id}) | parent=${parentName} | checked=${checked} | totalRows=${rows.length}`,
      );
    }
  }

  console.log(`\nChecked ${checkedChildren} child ledger(s). ${brokenCount} broken.`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("XP ledger check failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
