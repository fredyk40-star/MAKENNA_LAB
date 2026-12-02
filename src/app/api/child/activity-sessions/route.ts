import { NextResponse } from "next/server";
import { z } from "zod";

import { csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { getCurrentChildId } from "@/lib/auth/child-session";
import {
  childActivitySessionSchemas,
  isChildActivitySessionId,
} from "@/lib/child-activity-sessions";
import {
  deleteChildActivitySession,
  getChildActivitySession,
  saveChildActivitySession,
} from "@/services/child-activity-sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sessionEnvelopeSchema = z.object({
  version: z.literal(1),
  state: z.unknown(),
});

function invalidActivityResponse() {
  return NextResponse.json(
    { ok: false, error: { code: "validation", message: "Invalid activity session" } },
    { status: 400 },
  );
}

export async function GET(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  const activityId = new URL(request.url).searchParams.get("activityId");
  if (!activityId || !isChildActivitySessionId(activityId)) {
    return invalidActivityResponse();
  }

  const value = await getChildActivitySession(childId, activityId);
  if (value === null) return NextResponse.json({ ok: true, session: null });

  let stored: unknown;
  try {
    stored = JSON.parse(value);
  } catch {
    console.error("[child-activity-session] Stored session is not valid JSON", { activityId });
    return NextResponse.json(
      { ok: false, error: { code: "invalid_session", message: "Saved activity data could not be read." } },
      { status: 500 },
    );
  }

  const envelope = sessionEnvelopeSchema.safeParse(stored);
  const state = envelope.success
    ? childActivitySessionSchemas[activityId].safeParse(envelope.data.state)
    : null;
  if (!state?.success) {
    console.error("[child-activity-session] Stored session failed validation", { activityId });
    return NextResponse.json(
      { ok: false, error: { code: "invalid_session", message: "Saved activity data could not be read." } },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, session: { state: state.data } });
}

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
    "child-activity-session-save",
    600,
    10 * 60 * 1000,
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

  const requestSchema = z.object({
    activityId: z.string(),
    state: z.unknown(),
  });
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || !isChildActivitySessionId(parsed.data.activityId)) {
    return invalidActivityResponse();
  }

  const state = childActivitySessionSchemas[parsed.data.activityId].safeParse(parsed.data.state);
  if (!state.success) return invalidActivityResponse();

  const value = JSON.stringify({ version: 1, state: state.data });
  if (Buffer.byteLength(value, "utf8") > 8192) {
    return NextResponse.json(
      { ok: false, error: { code: "validation", message: "Activity session is too large to save." } },
      { status: 413 },
    );
  }

  await saveChildActivitySession(childId, parsed.data.activityId, value);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(
    request,
    "child-activity-session-delete",
    30,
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

  const parsed = z.object({ activityId: z.string() }).safeParse(body);
  if (!parsed.success || !isChildActivitySessionId(parsed.data.activityId)) {
    return invalidActivityResponse();
  }

  await deleteChildActivitySession(childId, parsed.data.activityId);
  return NextResponse.json({ ok: true });
}
