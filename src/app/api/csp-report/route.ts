import { NextResponse } from "next/server";

import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { telemetryFromCspReport } from "@/lib/telemetry/events";
import { recordClientEvent } from "@/lib/telemetry/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REPORTS = 20;

/**
 * CSP reporting endpoint. Accepts both the legacy `application/csp-report`
 * shape and the Reporting API `application/reports+json` array so the policy
 * can stay report-only until the violations are understood.
 */
export async function POST(request: Request) {
  const limit = await checkRateLimit(`csp-report:${clientIp(request)}`, 60, 60 * 1000);
  if (!limit.allowed) {
    return new NextResponse(null, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 32_000) {
      return new NextResponse(null, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const records = Array.isArray(body) ? body.slice(0, MAX_REPORTS) : [body];
  let stored = 0;
  for (const record of records) {
    const event = telemetryFromCspReport(record);
    if (!event) continue;
    await recordClientEvent(event, request);
    stored += 1;
  }

  return new NextResponse(null, {
    status: stored > 0 ? 202 : 400,
    headers: { "Cache-Control": "private, no-store" },
  });
}
