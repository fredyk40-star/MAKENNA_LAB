import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { getChild, updateChild } from "@/services/parent";
import { childUpdateSchema, fieldErrors } from "@/lib/validation/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const { id } = await params;
    return NextResponse.json({ ok: true, child: await getChild(user.id, id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "parent-child-update", 30, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childUpdateSchema.safeParse(await readJson(request));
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
    const child = await updateChild(user.id, id, parsed.data);
    return NextResponse.json({ ok: true, child });
  } catch (error) {
    return authErrorResponse(error);
  }
}
