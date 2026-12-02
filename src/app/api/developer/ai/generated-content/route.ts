import { NextResponse } from "next/server";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";

import { generatedContentHashMatches } from "@/lib/ai/content-hash";
import { authErrorResponse } from "@/lib/auth/api";
import { developerListInput } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { db } from "@/lib/db";
import { aiGeneratedContent } from "@/lib/db/schema";
import type { Pagination } from "@/lib/developer/dto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.ai.read");
    const input = developerListInput(request);
    const conditions: SQL[] = [];
    if (input.search) {
      const term = `%${input.search.toLowerCase()}%`;
      conditions.push(
        sql`(lower(cast(${aiGeneratedContent.contentType} as char)) like ${term} or lower(cast(${aiGeneratedContent.jobId} as char)) like ${term})`,
      );
    }
    if (input.filter) {
      conditions.push(eq(aiGeneratedContent.reviewStatus, input.filter));
    }
    const where = conditions.length ? and(...conditions) : undefined;

    const [countRow] = await db
      .select({ value: sql<number>`count(*)` })
      .from(aiGeneratedContent)
      .where(where);
    const total = Number(countRow?.value ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
    const page = Math.min(input.page, totalPages);
    const pagination: Pagination = { page, pageSize: input.pageSize, total, totalPages };

    const rows = await db
      .select({
        id: aiGeneratedContent.id,
        jobId: aiGeneratedContent.jobId,
        contentType: aiGeneratedContent.contentType,
        content: aiGeneratedContent.content,
        metadata: aiGeneratedContent.metadata,
        reviewStatus: aiGeneratedContent.reviewStatus,
        safetyStatus: aiGeneratedContent.safetyStatus,
        contentHash: aiGeneratedContent.contentHash,
        version: aiGeneratedContent.version,
        publishedRefType: aiGeneratedContent.publishedRefType,
        publishedRefId: aiGeneratedContent.publishedRefId,
        publishedAt: aiGeneratedContent.publishedAt,
        reviewedAt: aiGeneratedContent.reviewedAt,
        reviewedBy: aiGeneratedContent.reviewedBy,
        createdAt: aiGeneratedContent.createdAt,
        updatedAt: aiGeneratedContent.updatedAt,
      })
      .from(aiGeneratedContent)
      .where(where)
      .orderBy(desc(aiGeneratedContent.reviewedAt), desc(aiGeneratedContent.id))
      .limit(input.pageSize)
      .offset((page - 1) * input.pageSize);

    return NextResponse.json({
      ok: true,
      items: rows.map((row) => ({
        ...row,
        hashMatches: generatedContentHashMatches(row.contentType, row.content, row.contentHash),
      })),
      pagination,
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
