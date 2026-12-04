import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { NOTIFICATION_EVENT_TYPES, sanitizePreferenceInput } from "@/lib/notifications/preferences";
import { requireParentUser } from "@/lib/parent/api";
import { requireStudentUser } from "@/lib/student/api";
import { requireOwnedChild } from "@/services/parent";
import {
  getNotificationPreferenceState,
  setNotificationPreferences,
  type NotificationOwner,
} from "@/services/notification-preferences";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ResolvedOwner = {
  owner: NotificationOwner;
  ownerId: string;
  /** True when the caller is a parent managing one of their children. */
  actingForChild: boolean;
};

const UNAUTHORIZED = {
  ok: false,
  error: { code: "unauthorized", message: "Sign in to manage notification preferences." },
} as const;

const FORBIDDEN_CHILD = {
  ok: false,
  error: { code: "forbidden", message: "You cannot manage notifications for that child." },
} as const;

async function resolveParentChild(childId: string): Promise<ResolvedOwner | null> {
  try {
    const parent = await requireParentUser();
    await requireOwnedChild(parent.id, childId);
    return { owner: { childId }, ownerId: parent.id, actingForChild: true };
  } catch (error) {
    if (error instanceof AuthError && error.code === "not_found") return null;
    if (error instanceof AuthError && error.code === "unauthorized") return null;
    throw error;
  }
}

async function resolveSelf(): Promise<ResolvedOwner | null> {
  try {
    const student = await requireStudentUser();
    return { owner: { childId: student.id }, ownerId: student.id, actingForChild: false };
  } catch {
    try {
      const parent = await requireParentUser();
      return { owner: { userId: parent.id }, ownerId: parent.id, actingForChild: false };
    } catch {
      return null;
    }
  }
}

export async function GET(request: Request) {
  try {
    const childId = new URL(request.url).searchParams.get("childId");
    const resolved = childId ? await resolveParentChild(childId) : await resolveSelf();
    if (!resolved) {
      return NextResponse.json(childId ? FORBIDDEN_CHILD : UNAUTHORIZED, {
        status: childId ? 403 : 401,
      });
    }
    const state = await getNotificationPreferenceState(resolved.owner);
    return NextResponse.json(
      {
        ok: true,
        preferences: state.preferences,
        locked: state.locked,
        eventTypes: NOTIFICATION_EVENT_TYPES,
        ...(childId ? { childId } : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      preferences?: unknown;
      childId?: unknown;
      lock?: unknown;
    };
    const preferences = sanitizePreferenceInput(body.preferences);
    if (Object.keys(preferences).length === 0) {
      return NextResponse.json(
        { ok: false, error: { code: "invalid_input", message: "No valid notification preferences supplied." } },
        { status: 400 },
      );
    }

    const childId = typeof body.childId === "string" ? body.childId.trim() : "";
    const resolved = childId ? await resolveParentChild(childId) : await resolveSelf();
    if (!resolved) {
      return NextResponse.json(childId ? FORBIDDEN_CHILD : UNAUTHORIZED, {
        status: childId ? 403 : 401,
      });
    }

    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "push-preferences", 30, 60 * 1000, resolved.ownerId));
    if (guarded) return guarded;

    // A parent editing their child's categories can pin them; a child editing
    // their own categories cannot change anything a parent has locked.
    const options = resolved.actingForChild
      ? { parentLock: body.lock === true }
      : { respectParentLock: Boolean(resolved.owner.childId) };

    await setNotificationPreferences(resolved.owner, preferences, options);
    const state = await getNotificationPreferenceState(resolved.owner);
    return NextResponse.json(
      {
        ok: true,
        preferences: state.preferences,
        locked: state.locked,
        ...(childId ? { childId } : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
