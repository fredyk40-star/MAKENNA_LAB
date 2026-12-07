import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import type { DeveloperContext } from "@/lib/developer/dto";
import { idParamSchema } from "@/lib/validation/developer";
import { getLessonReadiness } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    await requireTeacherApiUser();
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const readiness = await getLessonReadiness(parsedParams.data.id);
    return NextResponse.json({ ok: true, readiness, canManageWorkflow: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
