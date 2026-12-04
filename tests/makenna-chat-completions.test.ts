import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/ai-provider", () => ({
  generateGeminiJson: vi.fn(),
  generateGroqJson: vi.fn(),
  resolveMakennaBackendProvider: vi.fn(),
}));

vi.mock("server-only", () => ({}));

import { generateGroqJson, resolveMakennaBackendProvider } from "@/services/ai-provider";
import { POST } from "@/app/api/makenna/chat/completions/route";

const generateGroqJsonMock = vi.mocked(generateGroqJson);
const resolveMakennaBackendProviderMock = vi.mocked(resolveMakennaBackendProvider);

function completionRequest(body: unknown, token = "makenna-key-123") {
  return new Request("http://localhost/api/makenna/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

describe("In-house Makenna AI assistant backend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-key-123");
    vi.stubEnv("MAKENNA_AI_BACKEND_PROVIDER", "groq");
    resolveMakennaBackendProviderMock.mockReturnValue("groq");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejects tutor requests without a valid Makenna AI key", async () => {
    const response = await POST(
      completionRequest(
        { model: "makenna-tutor-1b", messages: [], response_format: { type: "json_object" } },
        "wrong-key",
      ),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ ok: false });
    expect(generateGroqJsonMock).not.toHaveBeenCalled();
  });

  it("returns an OpenAI-compatible chat completion for tutor JSON requests", async () => {
    generateGroqJsonMock.mockResolvedValue({
      data: { answer: "Fractions are parts of a whole." },
      usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
      provider: "groq",
      modelName: "makenna-tutor-1b",
      finishReason: "stop",
    });

    const response = await POST(
      completionRequest({
        model: "makenna-tutor-1b",
        messages: [
          { role: "system", content: "Return JSON." },
          { role: "user", content: "What is a fraction?" },
        ],
        response_format: { type: "json_object" },
        temperature: 0.4,
        max_tokens: 1100,
      }),
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      object: string;
      model: string;
      choices: Array<{ index: number; message: { role: string; content: string }; finish_reason: string }>;
      usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    };

    expect(payload.object).toBe("chat.completion");
    expect(payload.model).toBe("makenna-tutor-1b");
    expect(payload.choices[0]).toMatchObject({ index: 0, finish_reason: "stop" });
    expect(payload.choices[0].message.role).toBe("assistant");
    expect(JSON.parse(payload.choices[0].message.content)).toEqual({ answer: "Fractions are parts of a whole." });
    expect(payload.usage).toEqual({ prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 });

    expect(resolveMakennaBackendProviderMock).toHaveBeenCalled();
    expect(generateGroqJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        modelName: "openai/gpt-oss-120b",
        systemInstruction: "Return JSON.",
        prompt: "What is a fraction?",
        temperature: 0.4,
        maxOutputTokens: 1100,
      }),
    );
  });

  it("rejects response formats other than json_object", async () => {
    const response = await POST(
      completionRequest({
        model: "makenna-tutor-1b",
        messages: [{ role: "user", content: "Hi" }],
        response_format: { type: "text" },
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ ok: false, error: { code: "unsupported_response_format" } });
    expect(generateGroqJsonMock).not.toHaveBeenCalled();
  });
});
