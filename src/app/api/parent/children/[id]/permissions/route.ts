import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { updateChildPermissions } from "@/services/parent";
import { childPermissionsSchema, fieldErrors } from "@/lib/validation/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "parent-child-permissions", 30, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childPermissionsSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Invalid permissions.",
            fields: fieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const { id } = await params;
    return NextResponse.json({ ok: true, child: await updateChildPermissions(user.id, id, parsed.data) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
