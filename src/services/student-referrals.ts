import "server-only";

import { randomBytes } from "node:crypto";

import { AuthError } from "@/lib/auth/errors";
import { REFERRAL_GOAL, normalizeReferralPhone } from "@/lib/student/referrals";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export type ReferralRewardStatus = "pending" | "sent" | "cancelled";

export type ReferralStatus = {
  code: string;
  invitePath: string;
  /** False when the referral tables are unavailable, so the UI can hide the link. */
  enabled: boolean;
  qualifiedCount: number;
  goal: number;
  remaining: number;
  eligibleForReward: boolean;
  reward: null | {
    status: ReferralRewardStatus;
    phoneNumber: string;
    claimedAt: string;
  };
};

type ReferralCodeRow = {
  inviter_child_id: string;
  inviter_student_account_id: string | null;
  code: string;
};

type ReferralRow = {
  id: string;
  inviter_child_id: string;
  invitee_student_account_id: string;
  referral_code: string;
  status: "pending_verification" | "qualified" | "rejected";
  qualified_at: string | null;
};

type RewardRow = {
  inviter_child_id: string;
  inviter_student_account_id: string | null;
  qualified_count: number;
  phone_number: string;
  status: ReferralRewardStatus;
  claimed_at: string;
};

function makeCode(): string {
  // URL-safe, short, easy to share.
  return randomBytes(6).toString("base64url").slice(0, 10);
}

function invitePath(code: string): string {
  return `/student/signup?ref=${encodeURIComponent(code)}`;
}

/**
 * Self-signup learners are stored in `student_accounts` with their linked
 * MySQL child id. Recording that account id on the referral code lets us
 * reject the inviter using their own code.
 */
async function findInviterStudentAccountId(inviterChildId: string): Promise<string | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("student_accounts")
      .select("id")
      .eq("mysql_child_id", inviterChildId)
      .maybeSingle<{ id: string }>();
    if (error || !data?.id) return null;
    return data.id;
  } catch {
    return null;
  }
}

export async function getOrCreateReferralCode(
  inviterChildId: string,
  inviterStudentAccountId?: string | null,
): Promise<string> {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: existingError } = await supabase
    .from("student_referral_codes")
    .select("inviter_child_id, inviter_student_account_id, code")
    .eq("inviter_child_id", inviterChildId)
    .maybeSingle<ReferralCodeRow>();

  if (existingError) throw providerError("referral code lookup failed", existingError);
  if (existing?.code) {
    // Backfill inviter_student_account_id when we learn it.
    if (!existing.inviter_student_account_id && inviterStudentAccountId) {
      await supabase
        .from("student_referral_codes")
        .update({ inviter_student_account_id: inviterStudentAccountId })
        .eq("inviter_child_id", inviterChildId);
    }
    return existing.code;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeCode();
    const { data: created, error } = await supabase
      .from("student_referral_codes")
      .insert({
        inviter_child_id: inviterChildId,
        inviter_student_account_id: inviterStudentAccountId ?? null,
        code,
      })
      .select("code")
      .single<{ code: string }>();

    if (!error && created?.code) return created.code;
    // Unique collision on code: retry. If row already exists for inviter, read it.
    if (error?.code === "23505") {
      const { data: raced } = await supabase
        .from("student_referral_codes")
        .select("code")
        .eq("inviter_child_id", inviterChildId)
        .maybeSingle<{ code: string }>();
      if (raced?.code) return raced.code;
      continue;
    }
    if (error) throw providerError("referral code create failed", error);
  }

  throw new AuthError("internal_error", "Could not create an invite link. Please try again.");
}

export async function resolveReferralCode(
  code: string,
): Promise<{ inviterChildId: string; code: string } | null> {
  const trimmed = code.trim();
  if (!trimmed || trimmed.length > 24 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) return null;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("student_referral_codes")
    .select("inviter_child_id, code")
    .eq("code", trimmed)
    .maybeSingle<{ inviter_child_id: string; code: string }>();

  if (error) {
    console.error("[student-referrals] code resolve failed", errorDetail(error));
    return null;
  }
  if (!data) return null;
  return { inviterChildId: data.inviter_child_id, code: data.code };
}

export async function attachReferralToInvitee(args: {
  inviteeStudentAccountId: string;
  inviteeEmail: string;
  referralCode: string;
}): Promise<void> {
  const resolved = await resolveReferralCode(args.referralCode);
  if (!resolved) return;

  const supabase = getSupabaseAdmin();

  // Prevent obvious self-referral when inviter is also a self-signup account.
  const { data: inviterCodeRow } = await supabase
    .from("student_referral_codes")
    .select("inviter_student_account_id")
    .eq("code", resolved.code)
    .maybeSingle<{ inviter_student_account_id: string | null }>();
  if (inviterCodeRow?.inviter_student_account_id === args.inviteeStudentAccountId) {
    return;
  }

  // Store attribution on the invitee account (source of truth for qualification).
  await supabase
    .from("student_accounts")
    .update({
      referred_by_code: resolved.code,
      referred_by_child_id: resolved.inviterChildId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", args.inviteeStudentAccountId)
    .is("referred_by_child_id", null);

  // Create a pending referral row (unique per invitee).
  const { error } = await supabase.from("student_referrals").insert({
    inviter_child_id: resolved.inviterChildId,
    invitee_student_account_id: args.inviteeStudentAccountId,
    referral_code: resolved.code,
    status: "pending_verification",
  });

  if (error) {
    // Unique violation means this invitee was already attributed; ignore.
    if (error.code === "23505") return;
    console.error("[student-referrals] attach referral failed", errorDetail(error));
  }
}

export async function qualifyReferralForInvitee(inviteeStudentAccountId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();

  const { data: referral, error } = await supabase
    .from("student_referrals")
    .select("id, inviter_child_id, invitee_student_account_id, referral_code, status, qualified_at")
    .eq("invitee_student_account_id", inviteeStudentAccountId)
    .maybeSingle<ReferralRow>();

  if (error) {
    console.error("[student-referrals] qualify lookup failed", errorDetail(error));
    return;
  }
  if (!referral) return;
  if (referral.status === "qualified") return;

  // Never qualify a self-referral (defense in depth).
  const { data: inviterCode } = await supabase
    .from("student_referral_codes")
    .select("inviter_student_account_id")
    .eq("inviter_child_id", referral.inviter_child_id)
    .maybeSingle<{ inviter_student_account_id: string | null }>();
  if (inviterCode?.inviter_student_account_id === inviteeStudentAccountId) {
    await supabase
      .from("student_referrals")
      .update({ status: "rejected", updated_at: now })
      .eq("id", referral.id)
      .eq("status", "pending_verification");
    return;
  }

  await supabase
    .from("student_referrals")
    .update({ status: "qualified", qualified_at: referral.qualified_at ?? now, updated_at: now })
    .eq("id", referral.id)
    .in("status", ["pending_verification", "rejected"]);
}

function isMissingReferralSchema(error: unknown): boolean {
  const anyErr = error as { code?: string; message?: string; details?: string; hint?: string } | null;
  const msg = `${anyErr?.message ?? ""} ${anyErr?.details ?? ""} ${anyErr?.hint ?? ""}`.toLowerCase();
  return (
    anyErr?.code === "42P01" || // undefined_table
    anyErr?.code === "42703" || // undefined_column
    anyErr?.code === "PGRST202" || // missing function
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

export async function getReferralStatus(inviterChildId: string): Promise<ReferralStatus> {
  const supabase = getSupabaseAdmin();

  let code: string;
  try {
    const inviterStudentAccountId = await findInviterStudentAccountId(inviterChildId);
    code = await getOrCreateReferralCode(inviterChildId, inviterStudentAccountId);
  } catch (error) {
    // If the referral migration hasn't been applied, keep dashboard non-blocking.
    if (isMissingReferralSchema(error)) {
      const fallback = `pending-${inviterChildId.slice(0, 8)}`;
      return {
        code: fallback,
        invitePath: invitePath(fallback),
        enabled: false,
        qualifiedCount: 0,
        goal: REFERRAL_GOAL,
        remaining: REFERRAL_GOAL,
        eligibleForReward: false,
        reward: null,
      };
    }
    throw error;
  }

  const { count, error: countError } = await supabase
    .from("student_referrals")
    .select("id", { count: "exact", head: true })
    .eq("inviter_child_id", inviterChildId)
    .eq("status", "qualified");

  if (countError) {
    if (isMissingReferralSchema(countError)) {
      return {
        code,
        invitePath: invitePath(code),
        enabled: false,
        qualifiedCount: 0,
        goal: REFERRAL_GOAL,
        remaining: REFERRAL_GOAL,
        eligibleForReward: false,
        reward: null,
      };
    }
    throw providerError("referral count failed", countError);
  }

  const { data: reward, error: rewardError } = await supabase
    .from("student_airtime_rewards")
    .select("inviter_child_id, inviter_student_account_id, qualified_count, phone_number, status, claimed_at")
    .eq("inviter_child_id", inviterChildId)
    .maybeSingle<RewardRow>();

  if (rewardError) {
    if (isMissingReferralSchema(rewardError)) {
      const qualifiedCount = count ?? 0;
      return {
        code,
        invitePath: invitePath(code),
        enabled: false,
        qualifiedCount,
        goal: REFERRAL_GOAL,
        remaining: Math.max(0, REFERRAL_GOAL - qualifiedCount),
        eligibleForReward: false,
        reward: null,
      };
    }
    throw providerError("referral reward lookup failed", rewardError);
  }

  const qualifiedCount = count ?? 0;
  const eligibleForReward = qualifiedCount >= REFERRAL_GOAL && !reward;

  return {
    code,
    invitePath: invitePath(code),
    enabled: true,
    qualifiedCount,
    goal: REFERRAL_GOAL,
    remaining: Math.max(0, REFERRAL_GOAL - qualifiedCount),
    eligibleForReward,
    reward: reward
      ? {
          status: reward.status,
          phoneNumber: maskPhone(reward.phone_number),
          claimedAt: reward.claimed_at,
        }
      : null,
  };
}

export async function claimAirtimeReward(args: {
  inviterChildId: string;
  inviterStudentAccountId?: string | null;
  phoneNumber: string;
}): Promise<ReferralStatus> {
  const supabase = getSupabaseAdmin();
  const phone = normalizeReferralPhone(args.phoneNumber);
  if (!phone) {
    throw new AuthError(
      "validation_error",
      "Enter a valid phone number (for example +233XXXXXXXXX or 0XXXXXXXXX).",
    );
  }

  const inviterStudentAccountId =
    args.inviterStudentAccountId ?? (await findInviterStudentAccountId(args.inviterChildId));

  // Ensure code exists (and backfill inviter account id).
  await getOrCreateReferralCode(args.inviterChildId, inviterStudentAccountId);

  // Atomic path (preferred): DB counts qualified rows + inserts claim in one transaction.
  const { data: claimed, error: rpcError } = await supabase.rpc("claim_student_airtime_reward", {
    p_inviter_child_id: args.inviterChildId,
    p_inviter_student_account_id: inviterStudentAccountId,
    p_phone_number: phone,
    p_goal: REFERRAL_GOAL,
  });

  if (!rpcError) {
    // rpc returns the (new or existing) claim row; normalize to the usual status shape.
    void claimed;
    return getReferralStatus(args.inviterChildId);
  }

  // If the function isn't deployed yet, fall back to an app-side claim with safe checks.
  const msg = `${rpcError.message ?? ""} ${rpcError.code ?? ""}`.toLowerCase();
  const missingFn =
    rpcError.code === "PGRST202" ||
    msg.includes("claim_student_airtime_reward") ||
    msg.includes("function") && msg.includes("does not exist");
  if (!missingFn) {
    if (msg.includes("not_eligible")) {
      const status = await getReferralStatus(args.inviterChildId);
      throw new AuthError(
        "validation_error",
        `You need ${REFERRAL_GOAL} verified invites before claiming airtime. You have ${status.qualifiedCount}.`,
      );
    }
    throw providerError("airtime reward claim failed", rpcError);
  }

  const status = await getReferralStatus(args.inviterChildId);
  if (status.reward) return status;

  if (status.qualifiedCount < REFERRAL_GOAL) {
    throw new AuthError(
      "validation_error",
      `You need ${REFERRAL_GOAL} verified invites before claiming airtime. You have ${status.qualifiedCount}.`,
    );
  }

  const { error } = await supabase.from("student_airtime_rewards").insert({
    inviter_child_id: args.inviterChildId,
    inviter_student_account_id: inviterStudentAccountId,
    qualified_count: status.qualifiedCount,
    phone_number: phone,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") return getReferralStatus(args.inviterChildId);
    throw providerError("airtime reward claim failed", error);
  }

  return getReferralStatus(args.inviterChildId);
}

function maskPhone(phone: string): string {
  if (phone.length <= 4) return "****";
  const tail = phone.slice(-4);
  return `${"*".repeat(Math.max(0, phone.length - 4))}${tail}`;
}

function providerError(message: string, error: unknown): AuthError {
  console.error(`[student-referrals] ${message}`, errorDetail(error));
  return new AuthError("provider_error", "The invite service is unavailable. Please try again.");
}

function errorDetail(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (error && typeof error === "object") {
    const candidate = error as { message?: unknown; code?: unknown; error?: unknown };
    const parts: string[] = [];
    if (typeof candidate.message === "string") parts.push(candidate.message);
    if (typeof candidate.error === "string") parts.push(candidate.error);
    if (typeof candidate.code === "string") parts.push(candidate.code);
    if (parts.length > 0) return parts.join(" | ");
  }
  return String(error);
}
