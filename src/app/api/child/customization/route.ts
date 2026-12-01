import { NextResponse } from "next/server";

import { csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { getCurrentChildId } from "@/lib/auth/child-session";
import { childCustomizationSchema } from "@/lib/child-customization";
import { updateChildCustomization } from "@/services/child-customization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(
    request,
    "child-customization",
    20,
    60 * 60 * 1000,
    childId,
  ));
  if (guarded) return guarded;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "validation", message: "A valid JSON body is required" } },
      { status: 400 },
    );
  }

  const parsed = childCustomizationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation", message: "Choose a valid avatar or theme" } },
      { status: 400 },
    );
  }

  await updateChildCustomization(childId, parsed.data);
  return NextResponse.json({ ok: true });
}
