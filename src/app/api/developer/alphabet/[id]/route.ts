import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { db } from "@/lib/db";
import { letters } from "@/lib/db/schema/alphabet";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { alphabetLetterInputSchema } from "@/lib/validation/developer-alphabet";
import { getLetterWithExamples } from "@/services/alphabet";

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
    const [existing] = await db.select({ id: letters.id }).from(letters).where(eq(letters.id, id)).limit(1);
    if (!existing) return apiError("not_found", "Letter not found.", 404);

    const parsed = alphabetLetterInputSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const [duplicate] = await db
      .select({ id: letters.id })
      .from(letters)
      .where(
        and(
          eq(letters.uppercase, parsed.data.uppercase),
          eq(letters.lowercase, parsed.data.lowercase),
          ne(letters.id, id),
        ),
      )
      .limit(1);
    if (duplicate) {
      return apiError("conflict", "A letter with those uppercase and lowercase forms already exists.", 409);
    }

    await db
      .update(letters)
      .set({
        uppercase: parsed.data.uppercase,
        lowercase: parsed.data.lowercase,
        name: parsed.data.name,
        ipa: parsed.data.ipa,
        sortOrder: parsed.data.sortOrder,
      })
      .where(eq(letters.id, id));

    const item = await getLetterWithExamples(id);
    await recordAdminAudit(context, "developer.update", "alphabet_letter", id, {
      uppercase: parsed.data.uppercase,
      lowercase: parsed.data.lowercase,
      name: parsed.data.name,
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
      .select({ id: letters.id, uppercase: letters.uppercase, lowercase: letters.lowercase })
      .from(letters)
      .where(eq(letters.id, id))
      .limit(1);
    if (!existing) return apiError("not_found", "Letter not found.", 404);

    await db.delete(letters).where(eq(letters.id, id));
    await recordAdminAudit(context, "developer.delete", "alphabet_letter", id, {
      uppercase: existing.uppercase,
      lowercase: existing.lowercase,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
