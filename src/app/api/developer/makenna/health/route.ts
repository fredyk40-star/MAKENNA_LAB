import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { resolveMakennaBackendProvider } from "@/services/ai-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Developer-only health check for the in-house Makenna AI assistant backend.
 * Verifies that the backend key and its underlying generation provider are both
 * configured, without spending tokens on a real generation call.
 */
export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.ai.read");
    const provider = resolveMakennaBackendProvider();
    const backendKey = process.env.MAKENNA_AI_API_KEY?.trim();
    const underlyingKey = provider === "gemini" ? process.env.GEMINI_API_KEY?.trim() : process.env.GROQ_API_KEY?.trim();
    const configured = Boolean(backendKey && underlyingKey);
    return NextResponse.json({
      ok: true,
      backend: "makenna",
      provider,
      configured,
      status: configured ? "ok" : "not_configured",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
