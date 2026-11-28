import "server-only";

import { NextResponse } from "next/server";

import { getCurrentChildId } from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import type { StudentIdentity } from "@/lib/student/dto";
import { getStudentIdentity } from "@/services/student";

/**
 * Route-handler guard. A valid cookie is only the starting point: the service
 * re-checks child status, parent status, consent, permissions and age.
 */
export async function requireStudentUser(): Promise<StudentIdentity> {
  const childId = await getCurrentChildId();
  if (!childId) {
    throw new AuthError("unauthorized", "Sign in with your username and PIN to continue.");
  }
  return getStudentIdentity(childId);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AuthError("invalid_input", "Invalid request body.");
  }
}

export function validationError(fields: Record<string, string>): NextResponse {
  return NextResponse.json(
    { ok: false, error: { code: "validation_error", message: "Check your answers.", fields } },
    { status: 400 },
  );
}
