import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { db } from "@/lib/db";
import { letters } from "@/lib/db/schema/alphabet";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { alphabetLetterInputSchema } from "@/lib/validation/developer-alphabet";
import { getLetterWithExamples, listLettersWithExamples } from "@/services/alphabet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const items = await listLettersWithExamples();
    return NextResponse.json({ ok: true, letters: items });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-alphabet-write", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = alphabetLetterInputSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const [duplicate] = await db
      .select({ id: letters.id })
      .from(letters)
      .where(and(eq(letters.uppercase, parsed.data.uppercase), eq(letters.lowercase, parsed.data.lowercase)))
      .limit(1);
    if (duplicate) {
      return apiError("conflict", "A letter with those uppercase and lowercase forms already exists.", 409);
    }

    const [created] = await db.insert(letters).values(parsed.data).$returningId();
    const item = await getLetterWithExamples(created.id);
    await recordAdminAudit(context, "developer.create", "alphabet_letter", created.id, {
      uppercase: parsed.data.uppercase,
      lowercase: parsed.data.lowercase,
      name: parsed.data.name,
    });
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
