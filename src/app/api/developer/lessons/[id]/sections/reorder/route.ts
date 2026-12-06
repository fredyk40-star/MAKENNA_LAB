import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { moveLessonSection } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const reorderSchema = z.object({
  sectionId: z.string().trim().min(1).max(80),
  direction: z.enum(["up", "down"]),
});

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-lesson-section", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = reorderSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const items = await moveLessonSection(
      parsedParams.data.id,
      parsed.data.sectionId,
      parsed.data.direction,
      context,
    );
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return authErrorResponse(error);
  }
}
