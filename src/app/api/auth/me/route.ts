import { NextResponse } from "next/server";

import { apiError } from "@/lib/auth/api";
import { getCurrentUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return apiError("unauthorized", "You must be signed in.", 401);
  }
  return NextResponse.json({ ok: true, user });
}
