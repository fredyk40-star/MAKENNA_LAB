import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { lessons } from "@/lib/db/schema";
import { requireDeveloperApi } from "@/lib/developer/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RECENT_CODE_LIMIT = 10;

/** Returns recently used lesson codes for a subject so the builder can suggest a fresh code. */
export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.read");
    const guarded = await rateLimitGuard(
      request,
      "developer-lesson-codes",
      120,
      60 * 60 * 1000,
      context.user.id,
    );
    if (guarded) return guarded;

    const subjectId = new URL(request.url).searchParams.get("subjectId")?.trim() ?? "";
    if (!subjectId || subjectId.length > 36) {
      throw new AuthError("invalid_input", "Select a subject before loading lesson codes.");
    }

    const rows = await db
      .select({ code: lessons.code })
      .from(lessons)
      .where(eq(lessons.subjectId, subjectId))
      .orderBy(desc(lessons.createdAt), desc(lessons.id))
      .limit(RECENT_CODE_LIMIT);

    return NextResponse.json({
      ok: true,
      codes: rows.map((row) => row.code),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
