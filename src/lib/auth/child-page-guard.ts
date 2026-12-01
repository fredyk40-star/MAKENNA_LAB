import "server-only";

import { redirect } from "next/navigation";

import { getCurrentChildId } from "@/lib/auth/child-session";

/**
 * Server-page guard for the child portal. Invalid or missing child sessions
 * are redirected to the child login page.
 */
export async function requireChildPageUser(): Promise<string> {
  const childId = await getCurrentChildId();
  if (!childId) {
    redirect("/child/login?error=session");
  }
  return childId;
}
