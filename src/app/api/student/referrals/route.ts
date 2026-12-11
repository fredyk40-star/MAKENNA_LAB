import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/auth";
import { claimAirtimeReward, getReferralStatus } from "@/services/student-referrals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const claimSchema = z.object({
  phoneNumber: z
    .string({ error: "Enter your phone number." })
    .trim()
    .min(8, { error: "Enter a valid phone number." })
    .max(20, { error: "Phone number is too long." }),
});

export async function GET(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-referrals-read", 60, 60 * 60 * 1000, identity.id);
    if (guarded) return guarded;

    const status = await getReferralStatus(identity.id);
    return NextResponse.json({ ok: true, referral: status });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "student-referrals-claim", 10, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const parsed = claimSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    const status = await claimAirtimeReward({
      inviterChildId: identity.id,
      phoneNumber: parsed.data.phoneNumber,
    });
    return NextResponse.json({ ok: true, referral: status });
  } catch (error) {
    return authErrorResponse(error);
  }
}

