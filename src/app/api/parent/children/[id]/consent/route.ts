import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { clientIp } from "@/lib/security/rate-limit";
import { consentActionSchema, fieldErrors } from "@/lib/validation/parent";
import { updateChildConsent } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "parent-child-consent", 20, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = consentActionSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: fieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const { id } = await params;
    await updateChildConsent(user.id, id, parsed.data.action, {
      ipAddress: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({
      ok: true,
      message:
        parsed.data.action === "revoke"
          ? "Consent withdrawn. Child access has been paused and sessions were revoked."
          : "Consent granted. Child access can now be resumed by the parent.",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
