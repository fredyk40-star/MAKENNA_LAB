import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { db } from "@/lib/db";
import { letterExamples, letters } from "@/lib/db/schema/alphabet";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { alphabetExampleInputSchema } from "@/lib/validation/developer-alphabet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-alphabet-write", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const [letter] = await db.select({ id: letters.id }).from(letters).where(eq(letters.id, id)).limit(1);
    if (!letter) return apiError("not_found", "Letter not found.", 404);

    const parsed = alphabetExampleInputSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const [created] = await db
      .insert(letterExamples)
      .values({ ...parsed.data, letterId: id })
      .$returningId();
    const [item] = await db
      .select({
        id: letterExamples.id,
        word: letterExamples.word,
        description: letterExamples.description,
        imageUrl: letterExamples.imageUrl,
        audioUrl: letterExamples.audioUrl,
      })
      .from(letterExamples)
      .where(eq(letterExamples.id, created.id))
      .limit(1);

    await recordAdminAudit(context, "developer.create", "alphabet_example", created.id, {
      letterId: id,
      word: parsed.data.word,
    });
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
