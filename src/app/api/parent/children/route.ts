import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { clientIp } from "@/lib/security/rate-limit";
import { createChild, listChildren } from "@/services/parent";
import { childCreateSchema, fieldErrors } from "@/lib/validation/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireParentUser();
    return NextResponse.json({ ok: true, children: await listChildren(user.id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "parent-child-create", 20, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childCreateSchema.safeParse(await readJson(request));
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

    const child = await createChild(user.id, parsed.data, {
      ipAddress: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({ ok: true, child }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
