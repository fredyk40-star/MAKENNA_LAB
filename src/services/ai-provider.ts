import "server-only";

import { AuthError } from "@/lib/auth/errors";

/**
 * Server-only Gemini REST client.
 *
 * The API key is read exclusively from process.env on the server and is sent in
 * a header, never in a URL or a client payload. All model responses are parsed
 * as JSON and validated by the caller with Zod.
 */

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_TIMEOUT_MS = 45_000;

export type GeminiUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type GeminiJsonResult<T> = {
  data: T;
  usage: GeminiUsage;
  modelName: string;
  finishReason: string | null;
};

/** OpenAPI-style schema accepted by Gemini's structured JSON mode. */
export type GeminiResponseSchema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN";
  properties?: Record<string, GeminiResponseSchema>;
  required?: string[];
  items?: GeminiResponseSchema;
  enum?: string[];
  description?: string;
};

export type GeminiJsonRequest = {
  modelName: string;
  systemInstruction: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  responseSchema?: GeminiResponseSchema;
};

export class GeminiProviderError extends AuthError {
  readonly retryable: boolean;
  readonly status: number | null;
  readonly details: string | null;

  constructor(code: "provider_error" | "too_many_attempts", message: string, options: {
    retryable?: boolean;
    status?: number | null;
    details?: string | null;
  } = {}) {
    super(code, message);
    this.name = "GeminiProviderError";
    this.retryable = options.retryable ?? false;
    this.status = options.status ?? null;
    this.details = options.details ?? null;
  }
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function assertGeminiConfigured(): void {
  if (!isGeminiConfigured()) {
    throw new AuthError(
      "not_configured",
      "GEMINI_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation.",
    );
  }
}

function extractJson(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced?.[1] ?? trimmed).trim();
}

function providerMessage(_body: string, status: number): { message: string; retryable: boolean; details: string } {
  // Provider bodies can echo prompt text; only a status code is ever retained.
  const details = `http_${status}`;
  if (status === 429) {
    return {
      message: "Gemini rate limit reached. Please wait and try again.",
      retryable: true,
      details,
    };
  }
  if (status >= 500) {
    return {
      message: "Gemini is temporarily unavailable. Please try again shortly.",
      retryable: true,
      details,
    };
  }
  if (status === 400 || status === 403) {
    return {
      message: "Gemini rejected the generation request. Check the model configuration.",
      retryable: false,
      details,
    };
  }
  return { message: "Gemini could not complete the request.", retryable: false, details };
}

/**
 * Calls Gemini in JSON mode. Callers must still validate `data` with Zod; this
 * function only guarantees that the provider returned parseable JSON text.
 */
export async function generateGeminiJson<T = Record<string, unknown>>(
  request: GeminiJsonRequest,
): Promise<GeminiJsonResult<T>> {
  assertGeminiConfigured();
  const apiKey = process.env.GEMINI_API_KEY!;

  let response: Response;
  try {
    response = await fetch(
      `${GEMINI_ENDPOINT}/${encodeURIComponent(request.modelName)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS),
        cache: "no-store",
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: request.prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            ...(request.responseSchema ? { responseSchema: request.responseSchema } : {}),
            temperature: request.temperature ?? 0.5,
            maxOutputTokens: request.maxOutputTokens ?? 4096,
          },
        }),
      },
    );
  } catch (error) {
    const timedOut = error instanceof Error && /timeout|abort/i.test(error.name + error.message);
    throw new GeminiProviderError(
      timedOut ? "provider_error" : "provider_error",
      timedOut
        ? "Gemini timed out before returning a response. The job can be retried."
        : "Could not reach Gemini. The job can be retried.",
      { retryable: true, details: timedOut ? "timeout" : "network_error" },
    );
  }

  const raw = await response.text();
  if (!response.ok) {
    const normalized = providerMessage(raw, response.status);
    throw new GeminiProviderError(
      response.status === 429 ? "too_many_attempts" : "provider_error",
      normalized.message,
      { retryable: normalized.retryable, status: response.status, details: normalized.details },
    );
  }

  let payload: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
    promptFeedback?: { blockReason?: string; blockReasonMessage?: string };
  };
  try {
    payload = JSON.parse(raw) as typeof payload;
  } catch {
    throw new GeminiProviderError("provider_error", "Gemini returned an invalid response.", {
      details: "invalid_json_envelope",
    });
  }

  if (payload.promptFeedback?.blockReason) {
    throw new GeminiProviderError("provider_error", "Gemini blocked this generation request.", {
      status: null,
      details: `blocked_${payload.promptFeedback.blockReason}`,
    });
  }

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new GeminiProviderError("provider_error", "Gemini returned an empty response.", {
      details: "empty_response",
    });
  }

  let data: T;
  try {
    data = JSON.parse(extractJson(text)) as T;
  } catch {
    throw new GeminiProviderError("provider_error", "Gemini did not return valid structured JSON.", {
      details: "invalid_json_output",
    });
  }

  const inputTokens = Number(payload.usageMetadata?.promptTokenCount ?? 0);
  const outputTokens = Number(payload.usageMetadata?.candidatesTokenCount ?? 0);
  return {
    data,
    usage: {
      inputTokens,
      outputTokens,
      totalTokens: Number(payload.usageMetadata?.totalTokenCount ?? inputTokens + outputTokens),
    },
    modelName: request.modelName,
    finishReason: payload.candidates?.[0]?.finishReason ?? null,
  };
}
