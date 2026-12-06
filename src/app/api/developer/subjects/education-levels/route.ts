import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { z } from "zod";
import { listSubjectEducationLevels, updateSubjectEducationLevels } from "@/services/subject-education-levels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.object({
  displayName: z.string().max(120).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  displayOrder: z.number().int().min(0).max(1000).nullable().optional(),
  iconName: z.string().max(60).nullable().optional(),
  color: z.string().max(30).nullable().optional(),
});

const updateSchema = z.object({
  subjectId: z.string().trim().min(1).max(36),
  educationLevelIds: z.array(z.string().trim().min(1).max(36)).max(20),
  profiles: z.record(z.string().trim().min(1).max(36), profileSchema).optional(),
});

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const data = await listSubjectEducationLevels();
    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-subject-levels", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = updateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    const result = await updateSubjectEducationLevels(
      parsed.data.subjectId,
      parsed.data.educationLevelIds,
      parsed.data.profiles ?? {},
    );
    await recordAdminAudit(context, "developer.subject.education_levels.update", "subject", result.subjectId, {
      educationLevelIds: result.educationLevelIds,
      profiles: Object.keys(parsed.data.profiles ?? {}),
    });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
