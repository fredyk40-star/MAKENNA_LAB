import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import {
  kgLevelForClassId,
  kgLevelFromLabel,
  type KgLevelId,
} from "@/lib/kg/curriculum";
import type { StudentIdentity } from "@/lib/student/dto";

/**
 * Resolves the KG classroom from the child's seeded class link first, then the
 * parent-entered class label, then age as a last resort. Age 5 belongs to both
 * blueprint bands, so an explicit KG2 class link always wins.
 */
export async function resolveKgLevel(identity: StudentIdentity): Promise<KgLevelId> {
  const [row] = await db
    .select({ classId: children.classId, schoolClass: children.schoolClass })
    .from(children)
    .where(eq(children.id, identity.id))
    .limit(1);

  const fromClassId = kgLevelForClassId(row?.classId);
  if (fromClassId) return fromClassId;

  const fromLabel =
    kgLevelFromLabel(row?.schoolClass) ?? kgLevelFromLabel(identity.schoolClass);
  if (fromLabel) return fromLabel;

  return identity.ageYears <= 5 ? "kg1" : "kg2";
}
