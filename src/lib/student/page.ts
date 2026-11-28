import "server-only";

import { redirect } from "next/navigation";

import { getCurrentChildId } from "@/lib/auth/child-session";
import type { StudentIdentity } from "@/lib/student/dto";
import { getStudentIdentity } from "@/services/student";

/** Server-page guard. Invalid student sessions go to the student login page. */
export async function requireStudentPageUser(): Promise<StudentIdentity> {
  const childId = await getCurrentChildId();
  if (!childId) {
    redirect("/student/login");
  }
  return getStudentIdentity(childId);
}
