import "server-only";

import { cookies } from "next/headers";

import type { SessionContext } from "@/lib/auth/session";
import { generateToken, hashToken } from "@/lib/security/password";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type {
  StudentAccountSessionRow,
  StudentAccountStatus,
} from "@/lib/student-signup/types";

/**
 * Sessions for students who created their own account in Supabase.
 *
 * This is deliberately separate from the MySQL child session: self-signup
 * accounts live in the second database and must not be able to impersonate a
 * parent-created child. The cookie is only accepted by the self-signup guard.
 */

export const SELF_SIGNUP_SESSION_COOKIE = "makenna_student_account_session";
export const SELF_SIGNUP_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const INACTIVITY_LIMIT_MS = 8 * 60 * 60 * 1000;

export const selfSignupSessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(SELF_SIGNUP_SESSION_MAX_AGE_MS / 1000),
};

type SessionLookupRow = Pick<
  StudentAccountSessionRow,
  "id" | "student_id" | "expires_at" | "last_seen_at"
>;

export async function createSelfSignupSession(
  studentId: string,
  context: SessionContext = {},
): Promise<{ token: string; expiresAt: Date }> {
  const supabase = getSupabaseAdmin();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SELF_SIGNUP_SESSION_MAX_AGE_MS);

  const { error } = await supabase.from("student_account_sessions").insert({
    student_id: studentId,
    token_hash: hashToken(token),
    expires_at: expiresAt.toISOString(),
    ip_address: context.ipAddress?.slice(0, 45) ?? null,
    user_agent: context.userAgent?.slice(0, 2000) ?? null,
  });

  if (error) {
    console.error("[self-signup-session] insert failed", error.message);
    throw new Error("Could not create a student session.");
  }

  return { token, expiresAt };
}

export async function getSelfSignupSessionStudentId(token: string): Promise<string | null> {
  try {
    return await lookupSelfSignupSession(token);
  } catch (error) {
    console.error("[self-signup-session] lookup failed", error);
    return null;
  }
}

async function lookupSelfSignupSession(token: string): Promise<string | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("student_account_sessions")
    .select("id, student_id, expires_at, last_seen_at")
    .eq("token_hash", hashToken(token))
    .gt("expires_at", new Date().toISOString())
    .maybeSingle<SessionLookupRow>();

  if (error || !data) return null;

  if (Date.now() - new Date(data.last_seen_at).getTime() > INACTIVITY_LIMIT_MS) {
    await revokeSelfSignupSession(token);
    return null;
  }

  const { data: account } = await supabase
    .from("student_accounts")
    .select("id, status")
    .eq("id", data.student_id)
    .maybeSingle<{ id: string; status: StudentAccountStatus }>();

  if (!account || account.status !== "active") {
    await revokeSelfSignupSession(token);
    return null;
  }

  await supabase
    .from("student_account_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", data.id);

  return data.student_id;
}

export async function revokeSelfSignupSession(token: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("student_account_sessions")
    .delete()
    .eq("token_hash", hashToken(token));
  if (error) {
    console.error("[self-signup-session] revoke failed", error.message);
  }
}

export async function getSelfSignupSessionTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(SELF_SIGNUP_SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentSelfSignupStudentId(): Promise<string | null> {
  const token = await getSelfSignupSessionTokenFromCookies();
  if (!token) return null;
  return getSelfSignupSessionStudentId(token);
}
