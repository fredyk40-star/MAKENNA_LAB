import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  return NextResponse.json(
    { ok: true, publicKey },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
