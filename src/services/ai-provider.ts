import "server-only";

import { AuthError } from "@/lib/auth/errors";

/**
 * Server-only AI provider client.
 *
 * Three providers are supported and selected with `AI_PROVIDER`:
 *   - `gemini`  – Google Generative Language REST API (native JSON schema mode)
 *   - `groq`    – Groq's OpenAI-compatible chat completions API (JSON object mode)
 *   - `makenna` – MAKENNA AI's own OpenAI-compatible chat completions endpoint
 *                 (JSON object mode). Selected with `AI_PROVIDER=makenna` or by
 *                 setting `MAKENNA_AI_API_KEY` when no explicit provider is set.
 *
 * The Makenna AI backend is the in-house tutor backend behind the Makenna Tutor
 * assistant; it serves tutor conversations and generated content without third
 * party provider quotas. The backend itself lives in this project at
 * `/api/makenna/chat/completions` (OpenAI-compatible chat completions) and
 * delegates the actual generation to the configured underlying provider. Override
 * its endpoint with `MAKENNA_AI_API_BASE_URL` and its model with `MAKENNA_AI_MODEL`.
 *
 * When `AI_PROVIDER` is unset the provider is inferred: Makenna AI if
 * `MAKENNA_AI_API_KEY` is present, otherwise Groq if `GROQ_API_KEY` is present,
 * otherwise Gemini. API keys are read exclusively from process.env on the server
 * and are sent in headers, never in a URL or a client payload. All model
 * responses are parsed as JSON and validated by the caller with Zod.
 */

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MAKENNA_ENDPOINT = process.env.MAKENNA_AI_API_BASE_URL?.trim() || "http://127.0.0.1:3000/api/makenna/chat/completions";
const DEFAULT_TIMEOUT_MS = 45_000;

export type AiProviderName = "gemini" | "groq" | "makenna";

const DEFAULT_MODELS: Record<AiProviderName, string> = {
  gemini: "gemini-3.5-flash-lite",
  groq: "openai/gpt-oss-120b",
  makenna: process.env.MAKENNA_AI_MODEL?.trim() || "makenna-tutor-1b",
};
const DEPRECATED_GEMINI_MODELS: Record<string, string> = {
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
};

function normalizeGeminiModelName(modelName: string): string {
  return DEPRECATED_GEMINI_MODELS[modelName] ?? modelName;
}

export type AiUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

/** Retained alias: the tutor and AI Studio were written against this shape. */
export type GeminiUsage = AiUsage;

export type AiJsonResult<T> = {
  data: T;
  usage: AiUsage;
  provider: AiProviderName;
  modelName: string;
  finishReason: string | null;
};

export type GeminiJsonResult<T> = AiJsonResult<T>;

/** OpenAPI-style schema accepted by Gemini's structured JSON mode. */
export type GeminiResponseSchema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN";
  properties?: Record<string, GeminiResponseSchema>;
  required?: string[];
  items?: GeminiResponseSchema;
  minItems?: number;
  maxItems?: number;
  enum?: string[];
  description?: string;
};

export type AiJsonRequest = {
  modelName: string;
  systemInstruction: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  responseSchema?: GeminiResponseSchema;
};

export type GeminiJsonRequest = AiJsonRequest;

export class AiProviderError extends AuthError {
  override readonly code: "provider_error" | "too_many_attempts";
  readonly retryable: boolean;
  readonly status: number | null;
  readonly details: string | null;
  readonly provider: AiProviderName | null;
  readonly modelName: string | null;

  constructor(code: "provider_error" | "too_many_attempts", message: string, options: {
    retryable?: boolean;
    status?: number | null;
    details?: string | null;
    provider?: AiProviderName | null;
    modelName?: string | null;
  } = {}) {
    super(code, message);
    this.name = "AiProviderError";
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.status = options.status ?? null;
    this.details = options.details ?? null;
    this.provider = options.provider ?? null;
    this.modelName = options.modelName ?? null;
  }
}

/** Historical name; kept so existing imports keep compiling. */
export const GeminiProviderError = AiProviderError;

export function resolveAiProvider(): AiProviderName {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (configured === "gemini" || configured === "groq" || configured === "makenna") return configured;
  if (process.env.MAKENNA_AI_API_KEY?.trim()) return "makenna";
  if (process.env.GROQ_API_KEY?.trim()) return "groq";
  return "gemini";
}

/**
 * The underlying provider the in-house Makenna AI assistant backend delegates
 * the actual generation to. The backend itself now lives in this project (see
 * /api/makenna/chat/completions); it forwards tutor requests to an external
 * provider (Groq or Gemini) until a dedicated in-house model endpoint exists.
 */
export function resolveMakennaBackendProvider(): AiProviderName {
  const configured = process.env.MAKENNA_AI_BACKEND_PROVIDER?.trim().toLowerCase();
  if (configured === "gemini" || configured === "groq") return configured;
  const active = resolveAiProvider();
  if (active !== "makenna") return active;
  if (process.env.GROQ_API_KEY?.trim()) return "groq";
  return "gemini";
}

function providerLabel(provider: AiProviderName): string {
  if (provider === "gemini") return "Gemini";
  if (provider === "groq") return "Groq";
  return "Makenna AI";
}

function providerKey(provider: AiProviderName): string | undefined {
  if (provider === "gemini") return process.env.GEMINI_API_KEY?.trim() || undefined;
  if (provider === "groq") return process.env.GROQ_API_KEY?.trim() || undefined;
  return process.env.MAKENNA_AI_API_KEY?.trim() || undefined;
}

/**
 * Keys from the common vendors are recognisable by prefix, so a key pasted
 * into the wrong variable is reported instead of being sent to an API that
 * will answer 401.
 */
const KEY_PREFIXES: Array<{ pattern: RegExp; vendor: string; hint: string }> = [
  {
    pattern: /^gsk_/,
    vendor: "Groq",
    hint: "Groq keys start with \"gsk_\" (https://console.groq.com/keys).",
  },
  { pattern: /^xai-/, vendor: "xAI (Grok)", hint: "xAI keys start with \"xai-\"." },
  {
    pattern: /^(AIza|AQ\.)/,
    vendor: "Google AI Studio (Gemini)",
    hint: "Gemini API keys start with \"AIza\" or \"AQ.\" (https://aistudio.google.com/apikey).",
  },
  { pattern: /^sk-ant-/, vendor: "Anthropic", hint: "Anthropic keys start with \"sk-ant-\"." },
  { pattern: /^sk-/, vendor: "OpenAI", hint: "OpenAI keys start with \"sk-\"." },
];

function keyIssueFor(provider: AiProviderName, key: string | undefined): string | null {
  if (!key) return null;
  // MAKENNA AI keys are in-house and are not issued by a third-party vendor, so
  // prefix-based vendor detection does not apply.
  if (provider === "makenna") return null;
  const detected = KEY_PREFIXES.find((entry) => entry.pattern.test(key));
  const expected = provider === "gemini" ? "Google AI Studio (Gemini)" : provider === "groq" ? "Groq" : "Makenna AI";
  if (!detected || detected.vendor === expected) return null;
  const varName = provider === "gemini" ? "GEMINI_API_KEY" : provider === "groq" ? "GROQ_API_KEY" : "MAKENNA_AI_API_KEY";
  return `${varName} holds a key for ${detected.vendor}, but the active AI provider is ${expected}. ${detected.hint}`;
}

/** Explains why a present key is unusable, or null when the key looks right. */
export function aiConfigurationIssue(): string | null {
  const provider = resolveAiProvider();
  return keyIssueFor(provider, providerKey(provider));
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

/** True when the provider that would actually serve a request has a usable key. */
export function isAiConfigured(): boolean {
  return Boolean(providerKey(resolveAiProvider())) && !aiConfigurationIssue();
}

export function assertGeminiConfigured(): void {
  if (!isGeminiConfigured()) {
    throw new AuthError(
      "not_configured",
      "GEMINI_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation.",
    );
  }
  const geminiIssue = keyIssueFor("gemini", process.env.GEMINI_API_KEY);
  if (geminiIssue) throw new AuthError("not_configured", geminiIssue);
}

export function assertAiConfigured(): void {
  const provider = resolveAiProvider();
  if (providerKey(provider)) {
    const issue = aiConfigurationIssue();
    if (issue) throw new AuthError("not_configured", issue);
    return;
  }
  throw new AuthError(
    "not_configured",
    provider === "gemini"
      ? "GEMINI_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation."
      : provider === "groq"
        ? "GROQ_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation."
        : "MAKENNA_AI_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation.",
  );
}

/**
 * Resolves the model name to send for the active provider. Model names saved
 * for one provider are not valid on the other API, so a mismatched name falls
 * back to the provider's env override or default. Deprecated Gemini models are
 * redirected so saved database settings do not keep calling retired models.
 */
function resolveAiModelNameForProvider(provider: AiProviderName, configuredModelName?: string | null): string {
  const configured = configuredModelName?.trim() ?? "";
  const looksGemini = /^gemini/i.test(configured);
  const compatible = configured && (provider === "gemini" ? looksGemini : !looksGemini);
  if (compatible) {
    return provider === "gemini" ? normalizeGeminiModelName(configured) : configured;
  }
  const envModel =
    provider === "gemini"
      ? process.env.GEMINI_MODEL?.trim()
      : provider === "groq"
        ? process.env.GROQ_MODEL?.trim()
        : process.env.MAKENNA_AI_MODEL?.trim();
  if (!envModel) return DEFAULT_MODELS[provider];
  if (provider === "gemini") return normalizeGeminiModelName(envModel);
  return envModel;
}

export function resolveAiModelName(configuredModelName?: string | null): string {
  return resolveAiModelNameForProvider(resolveAiProvider(), configuredModelName);
}

/** Redacts any configured provider key from text before it is logged or stored. */
export function redactAiSecrets(text: string): string {
  let redacted = text;
  for (const key of [process.env.GEMINI_API_KEY, process.env.GROQ_API_KEY, process.env.MAKENNA_AI_API_KEY]) {
    const trimmed = key?.trim();
    if (trimmed) redacted = redacted.split(trimmed).join("[redacted]");
  }
  return redacted;
}

function extractJson(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced?.[1] ?? trimmed).trim();
}

function providerMessage(
  provider: AiProviderName,
  _body: string,
  status: number,
): { message: string; retryable: boolean; details: string } {
  // Provider bodies can echo prompt text; only a status code is ever retained.
  const details = `http_${status}`;
  const label = providerLabel(provider);
  if (status === 429) {
    return {
      message: `${label} rate limit reached. Please wait and try again.`,
      retryable: true,
      details,
    };
  }
  if (status >= 500) {
    return {
      message: `${label} is temporarily unavailable. Please try again shortly.`,
      retryable: true,
      details,
    };
  }
  if (status === 400 || status === 403) {
    return {
      message: `${label} rejected the generation request. Check the model configuration.`,
      retryable: false,
      details,
    };
  }
  if (status === 404) {
    return {
      message: `${label} could not find the configured model or API endpoint. Check that the model is available for this API key.`,
      retryable: false,
      details,
    };
  }
  return { message: `${label} could not complete the request.`, retryable: false, details };
}

function supportsGeminiTemperature(modelName: string): boolean {
  const majorVersion = /^gemini-(\d+)(?:\.|-)/i.exec(modelName)?.[1];
  return !majorVersion || Number(majorVersion) < 3;
}

async function postJson(
  provider: AiProviderName,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      body: JSON.stringify(body),
    });
  } catch (error) {
    const timedOut = error instanceof Error && /timeout|abort/i.test(error.name + error.message);
    const label = providerLabel(provider);
    throw new AiProviderError(
      "provider_error",
      timedOut
        ? `${label} timed out before returning a response. The job can be retried.`
        : `Could not reach ${label}. The job can be retried.`,
      { retryable: true, details: timedOut ? "timeout" : "network_error" },
    );
  }

  const raw = await response.text();
  if (!response.ok) {
    const normalized = providerMessage(provider, raw, response.status);
    throw new AiProviderError(
      response.status === 429 ? "too_many_attempts" : "provider_error",
      normalized.message,
      { retryable: normalized.retryable, status: response.status, details: normalized.details },
    );
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new AiProviderError("provider_error", `${providerLabel(provider)} returned an invalid response.`, {
      details: "invalid_json_envelope",
    });
  }
}

/**
 * Calls Gemini in JSON mode. Callers must still validate `data` with Zod; this
 * function only guarantees that the provider returned parseable JSON text.
 */
export async function generateGeminiJson<T = Record<string, unknown>>(
  request: GeminiJsonRequest,
): Promise<AiJsonResult<T>> {
  assertGeminiConfigured();
  const provider: AiProviderName = "gemini";
  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const modelName = normalizeGeminiModelName(request.modelName);

  const payload = (await postJson(
    provider,
    `${GEMINI_ENDPOINT}/${encodeURIComponent(modelName)}:generateContent`,
    { "x-goog-api-key": apiKey },
    {
      systemInstruction: { parts: [{ text: request.systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: request.prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        ...(request.responseSchema ? { responseSchema: request.responseSchema } : {}),
        ...(supportsGeminiTemperature(modelName)
          ? { temperature: request.temperature ?? 0.5 }
          : {}),
        maxOutputTokens: request.maxOutputTokens ?? 4096,
      },
    },
    request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )) as {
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

  if (payload.promptFeedback?.blockReason) {
    throw new AiProviderError("provider_error", "Gemini blocked this generation request.", {
      status: null,
      details: `blocked_${payload.promptFeedback.blockReason}`,
    });
  }

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new AiProviderError("provider_error", "Gemini returned an empty response.", {
      details: "empty_response",
    });
  }

  let data: T;
  try {
    data = JSON.parse(extractJson(text)) as T;
  } catch {
    throw new AiProviderError("provider_error", "Gemini did not return valid structured JSON.", {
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
    provider,
    modelName,
    finishReason: payload.candidates?.[0]?.finishReason ?? null,
  };
}

/** gpt-oss and other reasoning models on Groq accept only their default temperature. */
function groqSupportsTemperature(modelName: string): boolean {
  return !/gpt-oss|reasoning/i.test(modelName);
}

/**
 * gpt-oss counts its hidden reasoning in max_completion_tokens, so keep the
 * effort low: tutor answers have small budgets and long reasoning would leave
 * no room for the JSON body.
 */
function groqReasoningEffort(modelName: string): { reasoning_effort: "low" } | Record<string, never> {
  return /gpt-oss/i.test(modelName) ? { reasoning_effort: "low" } : {};
}

/**
 * Calls Groq's OpenAI-compatible chat completions API in JSON object mode.
 * Groq has no Gemini-style schema mode, so the expected shape is described in
 * the system message and the caller's Zod schema remains the source of truth.
 */
export async function generateGroqJson<T = Record<string, unknown>>(
  request: AiJsonRequest,
): Promise<AiJsonResult<T>> {
  if (!isGroqConfigured()) {
    throw new AuthError(
      "not_configured",
      "GROQ_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation.",
    );
  }
  const groqIssue = keyIssueFor("groq", process.env.GROQ_API_KEY);
  if (groqIssue) throw new AuthError("not_configured", groqIssue);
  const provider: AiProviderName = "groq";
  const apiKey = process.env.GROQ_API_KEY!.trim();

  // JSON mode requires the word "JSON" in the messages, and free-form schema
  // mode is not available, so the shape is spelled out for the model.
  const shape = request.responseSchema
    ? `\nThe JSON object must match this schema exactly:\n${JSON.stringify(request.responseSchema)}`
    : "";
  const systemInstruction =
    `${request.systemInstruction}\n\nReturn only a single valid JSON object and nothing else. ` +
    `Do not wrap it in markdown fences.${shape}`;

  const payload = (await postJson(
    provider,
    GROQ_ENDPOINT,
    { Authorization: `Bearer ${apiKey}` },
    {
      model: request.modelName,
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: request.prompt },
      ],
      response_format: { type: "json_object" },
      ...(groqSupportsTemperature(request.modelName)
        ? { temperature: request.temperature ?? 0.5 }
        : {}),
      ...groqReasoningEffort(request.modelName),
      max_completion_tokens: request.maxOutputTokens ?? 4096,
    },
    request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )) as {
    choices?: Array<{
      message?: { content?: string | null; refusal?: string | null };
      finish_reason?: string | null;
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    error?: { message?: string };
  };

  if (payload.error?.message) {
    throw new AiProviderError("provider_error", "Groq blocked this generation request.", {
      status: null,
      details: "provider_error_object",
    });
  }

  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new AiProviderError("provider_error", "Groq returned an empty response.", {
      details: "empty_response",
    });
  }

  let data: T;
  try {
    data = JSON.parse(extractJson(text)) as T;
  } catch {
    throw new AiProviderError("provider_error", "Groq did not return valid structured JSON.", {
      details: "invalid_json_output",
    });
  }

  const inputTokens = Number(payload.usage?.prompt_tokens ?? 0);
  const outputTokens = Number(payload.usage?.completion_tokens ?? 0);
  return {
    data,
    usage: {
      inputTokens,
      outputTokens,
      totalTokens: Number(payload.usage?.total_tokens ?? inputTokens + outputTokens),
    },
    provider,
    modelName: request.modelName,
    finishReason: payload.choices?.[0]?.finish_reason ?? null,
  };
}

/**
 * Calls MAKENNA AI's own OpenAI-compatible chat completions endpoint in JSON
 * object mode. This is the backend behind the Makenna AI assistant: it serves
 * tutor conversations and generated content without third-party quotas.
 */
export async function generateMakennaAiJson<T = Record<string, unknown>>(
  request: AiJsonRequest,
): Promise<AiJsonResult<T>> {
  if (!process.env.MAKENNA_AI_API_KEY?.trim()) {
    throw new AuthError(
      "not_configured",
      "MAKENNA_AI_API_KEY is not configured on the server. Add it to the deployment environment to enable AI generation.",
    );
  }
  const provider: AiProviderName = "makenna";
  const apiKey = process.env.MAKENNA_AI_API_KEY.trim();
  const modelName = resolveAiModelName(request.modelName);

  const shape = request.responseSchema
    ? `\nThe JSON object must match this schema exactly:\n${JSON.stringify(request.responseSchema)}`
    : "";
  const systemInstruction =
    `${request.systemInstruction}\n\nReturn only a single valid JSON object and nothing else. ` +
    `Do not wrap it in markdown fences.${shape}`;

  const payload = (await postJson(
    provider,
    MAKENNA_ENDPOINT,
    { Authorization: `Bearer ${apiKey}` },
    {
      model: modelName,
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: request.prompt },
      ],
      response_format: { type: "json_object" },
      ...(request.temperature ? { temperature: request.temperature } : {}),
      max_tokens: request.maxOutputTokens ?? 4096,
    },
    request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )) as {
    choices?: Array<{ message?: { content?: string | null; refusal?: string | null }; finish_reason?: string | null }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    error?: { message?: string };
  };

  if (payload.error?.message) {
    throw new AiProviderError("provider_error", "Makenna AI blocked this generation request.", {
      status: null,
      details: "provider_error_object",
    });
  }

  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new AiProviderError("provider_error", "Makenna AI returned an empty response.", { details: "empty_response" });
  }

  let data: T;
  try {
    data = JSON.parse(extractJson(text)) as T;
  } catch {
    throw new AiProviderError("provider_error", "Makenna AI did not return valid structured JSON.", {
      details: "invalid_json_output",
    });
  }

  const inputTokens = Number(payload.usage?.prompt_tokens ?? 0);
  const outputTokens = Number(payload.usage?.completion_tokens ?? 0);
  return {
    data,
    usage: {
      inputTokens,
      outputTokens,
      totalTokens: Number(payload.usage?.total_tokens ?? inputTokens + outputTokens),
    },
    provider,
    modelName,
    finishReason: payload.choices?.[0]?.finish_reason ?? null,
  };
}

function hasUsableProviderKey(provider: AiProviderName): boolean {
  const key = providerKey(provider);
  return Boolean(key) && !keyIssueFor(provider, key);
}

const FALLBACK_PROVIDER_ORDER: Record<AiProviderName, AiProviderName[]> = {
  gemini: ["groq", "makenna"],
  groq: ["gemini", "makenna"],
  makenna: ["groq", "gemini"],
};

async function generateForProvider<T>(
  provider: AiProviderName,
  request: AiJsonRequest,
  useRequestedModel = true,
): Promise<AiJsonResult<T>> {
  const providerRequest = {
    ...request,
    modelName: resolveAiModelNameForProvider(provider, useRequestedModel ? request.modelName : null),
  };
  try {
    if (provider === "makenna") return await generateMakennaAiJson<T>(providerRequest);
    if (provider === "groq") return await generateGroqJson<T>(providerRequest);
    return await generateGeminiJson<T>(providerRequest);
  } catch (error) {
    if (!(error instanceof AiProviderError) || error.provider === provider) throw error;
    throw new AiProviderError(error.code, error.message, {
      retryable: error.retryable,
      status: error.status,
      details: error.details,
      provider,
      modelName: providerRequest.modelName,
    });
  }
}

/**
 * Provider-agnostic entry point. Retryable outages and rate limits may use
 * another explicitly configured provider; permanent configuration/request
 * errors never trigger a provider switch.
 */
export async function generateAiJson<T = Record<string, unknown>>(
  request: AiJsonRequest,
): Promise<AiJsonResult<T>> {
  const provider = resolveAiProvider();
  let primaryError: AiProviderError;
  try {
    return await generateForProvider<T>(provider, request);
  } catch (error) {
    if (!(error instanceof AiProviderError) || !(error.retryable || error.code === "too_many_attempts")) {
      throw error;
    }
    primaryError = error;
  }

  const fallbacks = FALLBACK_PROVIDER_ORDER[provider].filter(
    (candidate) => hasUsableProviderKey(candidate),
  );
  let lastError: AiProviderError | null = null;
  for (const fallback of fallbacks) {
    try {
      return await generateForProvider<T>(fallback, request, false);
    } catch (error) {
      if (!(error instanceof AiProviderError)) throw error;
      lastError = error;
      if (!(error.retryable || error.code === "too_many_attempts")) throw error;
    }
  }
  throw lastError ?? primaryError;
}
