import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { db } from "@/lib/db";
import { letterExamples } from "@/lib/db/schema/alphabet";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { alphabetExampleInputSchema } from "@/lib/validation/developer-alphabet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-alphabet-write", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const [existing] = await db
      .select({ id: letterExamples.id, letterId: letterExamples.letterId, word: letterExamples.word })
      .from(letterExamples)
      .where(eq(letterExamples.id, id))
      .limit(1);
    if (!existing) return apiError("not_found", "Example word not found.", 404);

    const parsed = alphabetExampleInputSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    await db.update(letterExamples).set(parsed.data).where(eq(letterExamples.id, id));
    const [item] = await db
      .select({
        id: letterExamples.id,
        word: letterExamples.word,
        description: letterExamples.description,
        imageUrl: letterExamples.imageUrl,
        audioUrl: letterExamples.audioUrl,
      })
      .from(letterExamples)
      .where(eq(letterExamples.id, id))
      .limit(1);

    await recordAdminAudit(context, "developer.update", "alphabet_example", id, {
      letterId: existing.letterId,
      word: parsed.data.word,
    });
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-alphabet-write", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const [existing] = await db
      .select({ id: letterExamples.id, letterId: letterExamples.letterId, word: letterExamples.word })
      .from(letterExamples)
      .where(eq(letterExamples.id, id))
      .limit(1);
    if (!existing) return apiError("not_found", "Example word not found.", 404);

    await db.delete(letterExamples).where(eq(letterExamples.id, id));
    await recordAdminAudit(context, "developer.delete", "alphabet_example", id, {
      letterId: existing.letterId,
      word: existing.word,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
