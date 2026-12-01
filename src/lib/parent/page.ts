import "server-only";

import { redirect } from "next/navigation";

import type { PublicUser } from "@/lib/auth/dto";
import { getCurrentUser } from "@/lib/auth/session";
import { hasParentPortalAccess } from "@/lib/parent/access";

/** Server-side page guard. Session validity is always checked against the DB. */
export async function requirePortalUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/parent/dashboard");
  }
  return user;
}

/**
 * Page guard for the parent portal. A signed-in account without a parent
 * profile (for example an administrator) previously reached service calls that
 * threw "Parent profile not found" during the Server Component render, which
 * surfaced as a 500 / React error #441. Redirect those users to sign in with a
 * parent account instead of rendering a broken page.
 */
export async function requireParentPageUser(): Promise<PublicUser> {
  const user = await requirePortalUser();
  if (!(await hasParentPortalAccess(user.id))) {
    redirect("/login?next=/parent/dashboard");
  }
  return user;
}
