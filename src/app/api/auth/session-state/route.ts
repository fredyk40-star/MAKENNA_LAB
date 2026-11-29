import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import {
  getChildSessionTokenFromCookies,
  getChildSessionChildId,
} from "@/lib/auth/child-session";
import { getSessionTokenFromCookies, getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roles, userRoles } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Minimal, non-sensitive session state for the public header. It answers only
 * "is someone signed in?" and a broad role group so marketing links can be
 * hidden. No user data, email address or identifier is returned.
 */
export async function GET() {
  try {
    const parentToken = await getSessionTokenFromCookies();
    const parentUser = parentToken ? await getSessionUser(parentToken) : null;

    const childToken = await getChildSessionTokenFromCookies();
    const childId = childToken ? await getChildSessionChildId(childToken) : null;

    let role: "parent" | "developer" | "student" | null = null;
    if (parentUser) {
      try {
        const assigned = await db
          .select({ code: roles.code })
          .from(roles)
          .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
          .where(eq(userRoles.userId, parentUser.id));
        const codes = new Set(assigned.map((row) => row.code));
        role = codes.has("super_admin") ? "developer" : "parent";
      } catch (error) {
        console.error("session-state role lookup failed", error);
        role = "parent";
      }
    } else if (childId) {
      role = "student";
    }

    return NextResponse.json(
      { ok: true, authenticated: Boolean(parentUser || childId), role },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("session-state failed", error);
    return NextResponse.json(
      { ok: true, authenticated: false, role: null },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
