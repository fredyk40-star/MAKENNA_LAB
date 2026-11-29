import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { deletionDecisionSchema, developerFieldErrors } from "@/lib/validation/developer";
import { processDeletionRequest } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; requestId: string }> };

const paramsSchema = z.object({
  id: z.string().min(1).max(80),
  requestId: z.string().min(1).max(80),
});

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.users.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-deletion-decision", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsedParams.error),
          },
        },
        { status: 400 },
      );
    }
    const parsed = deletionDecisionSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const result = await processDeletionRequest(
      parsedParams.data.requestId,
      parsed.data.decision,
      context,
      parsed.data.note,
    );
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
