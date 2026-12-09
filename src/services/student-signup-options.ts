import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { classes, teacherClassLinks } from "@/lib/db/schema";

/**
 * Class options for the student signup form.
 *
 * The options are read from the existing MySQL curriculum catalog so a
 * self-signup record can point at a real class id. If MySQL is unreachable the
 * form still renders with the seeded class names, and the chosen name is
 * stored in Supabase either way.
 */

export type SignupClassOption = {
  id: string | null;
  code: string;
  name: string;
};

const FALLBACK_CLASSES: SignupClassOption[] = [
  { id: null, code: "kg1", name: "KG1" },
  { id: null, code: "kg2", name: "KG2" },
  { id: null, code: "basic1", name: "Basic 1" },
  { id: null, code: "basic2", name: "Basic 2" },
  { id: null, code: "basic3", name: "Basic 3" },
  { id: null, code: "basic4", name: "Basic 4" },
  { id: null, code: "basic5", name: "Basic 5" },
  { id: null, code: "basic6", name: "Basic 6" },
  { id: null, code: "jhs1", name: "JHS 1" },
  { id: null, code: "jhs2", name: "JHS 2" },
  { id: null, code: "jhs3", name: "JHS 3" },
];

export async function getSignupClassOptions(): Promise<SignupClassOption[]> {
  try {
    const rows = await db
      .select({ id: classes.id, code: classes.code, name: classes.name })
      .from(classes)
      .orderBy(classes.name);
    return rows.length > 0 ? rows : FALLBACK_CLASSES;
  } catch (error) {
    console.error("[student-signup] class catalog unavailable, using fallback", error);
    return FALLBACK_CLASSES;
  }
}

/**
 * Classes that at least one teacher is linked to. Choosing one of these is what
 * allows that teacher to see class-level progress once accounts are linked.
 */
export async function getTeacherClassOptions(): Promise<SignupClassOption[]> {
  try {
    const rows = await db
      .select({ id: classes.id, code: classes.code, name: classes.name })
      .from(classes)
      .innerJoin(teacherClassLinks, eq(teacherClassLinks.classId, classes.id));
    const seen = new Set<string>();
    return rows
      .filter((row) => {
        if (seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error("[student-signup] teacher class catalog unavailable", error);
    return [];
  }
}
