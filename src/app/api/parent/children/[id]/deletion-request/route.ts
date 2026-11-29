import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { requestChildDeletion } from "@/services/parent";
import { childDeletionRequestSchema, fieldErrors } from "@/lib/validation/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "parent-child-deletion", 10, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childDeletionRequestSchema.safeParse(await readJson(request));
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
    await requestChildDeletion(user.id, id, parsed.data.reason);
    return NextResponse.json({
      ok: true,
      message: "Deletion request queued for administrative review. No data was removed automatically.",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
