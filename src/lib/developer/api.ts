import "server-only";

import { NextResponse } from "next/server";
import type { z } from "zod";

import { AuthError } from "@/lib/auth/errors";
import { developerFieldErrors, listQuerySchema } from "@/lib/validation/developer";

export async function readDeveloperJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("Invalid body");
    }
    return body as Record<string, unknown>;
  } catch {
    throw new AuthError("invalid_input", "Invalid request body.");
  }
}

export function developerValidationResponse(error: z.ZodError): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "validation_error",
        message: "Check the highlighted fields.",
        fields: developerFieldErrors(error),
      },
    },
    { status: 400 },
  );
}

export function developerListInput(request: Request) {
  const url = new URL(request.url);
  const parsed = listQuerySchema.safeParse({
    page: url.searchParams.get("page") ?? 1,
    pageSize: url.searchParams.get("pageSize") ?? 20,
    search: url.searchParams.get("search") ?? "",
    filter: url.searchParams.get("filter") ?? "",
    sort: url.searchParams.get("sort") ?? "",
  });
  if (!parsed.success) {
    throw new AuthError("invalid_input", "Invalid list query.");
  }
  return parsed.data;
}
