import { NextResponse } from "next/server";

import { apiError } from "@/lib/auth/api";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { sanitizeTelemetry } from "@/lib/telemetry/events";
import { recordClientEvent } from "@/lib/telemetry/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_000;

/**
 * Anonymous client error endpoint. It is intentionally CSRF-free (errors can
 * fire before a token exists) but rate-limited, size-capped, and sanitized
 * before anything is written.
 */
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) {
    return apiError("payload_too_large", "Telemetry report is too large.", 413);
  }

  const limit = await checkRateLimit(`telemetry:${clientIp(request)}`, 30, 60 * 1000);
  if (!limit.allowed) {
    return new NextResponse(null, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return apiError("payload_too_large", "Telemetry report is too large.", 413);
    }
    body = JSON.parse(text);
  } catch {
    return apiError("invalid_input", "Invalid telemetry report.", 400);
  }

  const event = sanitizeTelemetry(body);
  if (!event) {
    return apiError("invalid_input", "Unsupported telemetry report.", 400);
  }

  await recordClientEvent(event, request);
  return new NextResponse(null, { status: 202, headers: { "Cache-Control": "private, no-store" } });
}
