import { NextResponse } from "next/server";

import { getPushConfigurationStatus } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reports non-secret VAPID health only: no keys or subject values are exposed. */
export async function GET() {
  return NextResponse.json(
    { ok: true, status: getPushConfigurationStatus() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
