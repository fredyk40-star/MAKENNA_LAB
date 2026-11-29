import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { getDeveloperStudent } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    await requireDeveloperApi(request, "developer.students.read");
    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);
    return NextResponse.json({ ok: true, student: await getDeveloperStudent(parsed.data.id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
