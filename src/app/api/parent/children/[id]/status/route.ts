import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { setChildStatus } from "@/services/parent";
import { childStatusSchema, fieldErrors } from "@/lib/validation/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "parent-child-status", 30, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childStatusSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Invalid access status.",
            fields: fieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const { id } = await params;
    return NextResponse.json({ ok: true, child: await setChildStatus(user.id, id, parsed.data.status) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
