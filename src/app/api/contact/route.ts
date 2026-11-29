import { NextResponse } from "next/server";

import { apiError, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { contactFieldErrors, contactSchema } from "@/lib/validation/contact";
import { submitContactMessage } from "@/services/contact";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = csrfGuard(request);
  if (csrf) return csrf;

  const limited = await rateLimitGuard(request, "contact-submit", 5, 60 * 60 * 1000);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Check the form and try again.",
          fields: contactFieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  // Bots fill the hidden field. Return the same success shape without storing.
  if (parsed.data.website) {
    return NextResponse.json({ ok: true, message: "Thanks — your message was received." });
  }

  try {
    const result = await submitContactMessage(parsed.data);
    return NextResponse.json(
      {
        ok: true,
        message: "Thanks — your message was received. We'll get back to you soon.",
        stored: result.stored,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[contact] submission failed", error);
    return apiError("internal_error", "We couldn't send your message. Please try again.", 500);
  }
}
