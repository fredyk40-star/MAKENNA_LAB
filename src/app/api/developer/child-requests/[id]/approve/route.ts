import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerChildRequestApproveSchema } from "@/lib/validation/developer";
import { approveChildAccountRequest } from "@/services/child-account-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-child-request-approve", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = developerChildRequestApproveSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { id } = await params;
    const result = await approveChildAccountRequest(id, parsed.data, context);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
