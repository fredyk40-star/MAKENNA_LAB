import { NextResponse } from "next/server";

import { getVapidKeyVersion } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  return NextResponse.json(
    { ok: true, publicKey, keyVersion: getVapidKeyVersion() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
