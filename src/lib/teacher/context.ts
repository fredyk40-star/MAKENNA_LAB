import "server-only";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { AuthError } from "@/lib/auth/errors";
import { getCurrentUser } from "@/lib/auth/session";
import type { PublicUser } from "@/lib/auth/dto";
import { db } from "@/lib/db";
import { roles, userRoles } from "@/lib/db/schema";

async function hasTeacherRole(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(and(eq(userRoles.userId, userId), eq(roles.code, "teacher")))
    .limit(1);
  return Boolean(row);
}

async function getTeacherUser(): Promise<PublicUser | null> {
  const user = await getCurrentUser();
  if (!user || !user.emailVerified || !(await hasTeacherRole(user.id))) return null;
  return { ...user, roles: [...new Set([...user.roles, "teacher"])] };
}

export async function requireTeacherPageUser(): Promise<PublicUser> {
  const user = await getTeacherUser();
  if (!user) redirect("/teacher/login?next=/teacher/dashboard");
  return user;
}

export async function requireTeacherApiUser(): Promise<PublicUser> {
  const user = await getTeacherUser();
  if (!user) throw new AuthError("unauthorized", "Sign in as a teacher to use the classroom.");
  return user;
}
