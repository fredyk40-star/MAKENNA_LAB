import "server-only";

import { redirect } from "next/navigation";

import type { PublicUser } from "@/lib/auth/dto";
import { getCurrentUser } from "@/lib/auth/session";

/** Server-side page guard. Session validity is always checked against the DB. */
export async function requirePortalUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/parent/dashboard");
  }
  return user;
}
