import { NextResponse } from "next/server";

import { apiError, authErrorResponse } from "@/lib/auth/api";
import { developerListInput } from "@/lib/developer/api";
import { getCrudResource } from "@/lib/developer/registry";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { listCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "subjects",
  "age-groups",
  "curriculumSubjects",
  "curricula",
  "curriculum",
  "classes",
  "strands",
  "subStrands",
  "contentStandards",
  "curriculumIndicators",
]);

type Ctx = { params: Promise<{ resource: string }> };

export async function GET(request: Request, { params }: Ctx) {
  try {
    await requireTeacherApiUser();
    const { resource } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown option resource.", 404);
    getCrudResource(resource);
    const result = await listCrudResource(resource, developerListInput(request));
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
