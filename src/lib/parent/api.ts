import "server-only";

import { getCurrentUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import type { PublicUser } from "@/lib/auth/dto";
import { hasParentPortalAccess } from "@/lib/parent/access";

/** Shared authentication guard for parent-portal route handlers. */
export async function requireParentUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("unauthorized", "You must be signed in to use the parent portal.");
  }
  if (!(await hasParentPortalAccess(user.id))) {
    throw new AuthError("unauthorized", "You must have an active parent account to use the parent portal.");
  }
  return user;
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AuthError("invalid_input", "Invalid request body.");
  }
}
