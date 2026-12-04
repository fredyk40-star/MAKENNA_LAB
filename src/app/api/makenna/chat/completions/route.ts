import { NextResponse } from "next/server";

import { AuthError } from "@/lib/auth/errors";
import { generateGeminiJson, generateGroqJson, resolveMakennaBackendProvider } from "@/services/ai-provider";
import type { AiJsonResult } from "@/services/ai-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MakennaChatCompletionMessage = { role?: string; content?: string };
type MakennaChatCompletionRequest = {
  model?: string;
  messages?: MakennaChatCompletionMessage[];
  response_format?: { type?: string; json_schema?: Record<string, unknown> };
  temperature?: number;
  max_tokens?: number;
};

/**
 * In-house Makenna AI assistant backend (OpenAI-compatible chat completions).
 *
 * This route lives inside the MAKENNA LAB project and serves the Makenna Tutor
 * assistant: the AI provider forwards tutor generation requests here with the
 * `MAKENNA_AI_API_KEY` bearer token, the backend validates the key, and delegates
 * the actual generation to the configured underlying provider (Groq or Gemini).
 */
async function generateAssistantReply(input: Parameters<typeof generateGeminiJson>[0]) {
  const provider = resolveMakennaBackendProvider();
  if (provider === "gemini") return generateGeminiJson(input);
  if (provider === "groq") return generateGroqJson(input);
  throw new AuthError("not_configured", "The in-house Makenna AI assistant backend has no usable AI provider configured.");
}

function underlyingModelName(provider: ReturnType<typeof resolveMakennaBackendProvider>): string {
  if (provider === "gemini") return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
}

function assistantCompletionResponse(result: AiJsonResult<Record<string, unknown>>) {
  return NextResponse.json({
    id: "chatcmpl-makenna-inproject",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: result.modelName,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: JSON.stringify(result.data) },
        finish_reason: result.finishReason ?? "stop",
      },
    ],
    usage: {
      prompt_tokens: result.usage.inputTokens,
      completion_tokens: result.usage.outputTokens,
      total_tokens: result.usage.totalTokens,
    },
  });
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const expected = process.env.MAKENNA_AI_API_KEY?.trim();
  if (!expected || token !== expected) {
    return NextResponse.json({ ok: false, error: { code: "not_configured", message: "Missing or invalid Makenna AI API key." } }, { status: 401 });
  }

  let body: MakennaChatCompletionRequest;
  try {
    body = (await request.json()) as MakennaChatCompletionRequest;
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid_json", message: "Request body must be valid JSON." } }, { status: 400 });
  }

  if (body.response_format?.type !== "json_object") {
    return NextResponse.json(
      { ok: false, error: { code: "unsupported_response_format", message: "The in-house Makenna AI assistant backend only supports json_object responses." } },
      { status: 400 },
    );
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const systemText = messages.filter((message) => message.role === "system" && typeof message.content === "string").map((m) => m.content).join("\n");
  const userText = messages.filter((message) => message.role === "user" && typeof message.content === "string").map((m) => m.content).join("\n");
  const systemInstruction = systemText || "You are Makenna AI, a friendly tutor for Ghanaian learners.";
  const prompt = userText || "Respond with JSON.";

  try {
    const backendProvider = resolveMakennaBackendProvider();
    const result = await generateAssistantReply({
      modelName: underlyingModelName(backendProvider),
      systemInstruction,
      prompt,
      ...(body.temperature ? { temperature: body.temperature } : {}),
      ...(body.max_tokens ? { maxOutputTokens: body.max_tokens } : {}),
    });
    return assistantCompletionResponse(result);
  } catch (error) {
    if (error instanceof AuthError) {
      const status = error.code === "too_many_attempts" ? 429 : error.code === "provider_error" ? 502 : 503;
      return NextResponse.json({ ok: false, error: { code: error.code, message: error.message } }, { status });
    }
    throw error;
  }
}
