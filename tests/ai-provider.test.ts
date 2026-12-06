import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  AiProviderError,
  generateAiJson,
  generateGeminiJson,
  generateMakennaAiJson,
  resolveAiModelName,
} from "@/services/ai-provider";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Gemini model configuration", () => {
  it("uses the current default and redirects saved deprecated model names", () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_MODEL", "");

    expect(resolveAiModelName()).toBe("gemini-3.5-flash-lite");
    expect(resolveAiModelName("gemini-2.5-flash")).toBe("gemini-3.5-flash-lite");
  });

  it("omits deprecated sampling parameters for Gemini 3 models", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "AIza-test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "{\"ok\":true}" }] } }],
    })));
    vi.stubGlobal("fetch", fetchMock);

    await generateGeminiJson<{ ok: boolean }>({
      modelName: "gemini-2.5-flash",
      systemInstruction: "Return JSON.",
      prompt: "Respond with ok true.",
      temperature: 0.5,
    });

    expect(fetchMock.mock.calls[0]?.[0]).toContain("gemini-3.5-flash-lite:generateContent");
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.generationConfig).not.toHaveProperty("temperature");
  });

  it("explains model and endpoint availability errors without exposing provider bodies", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "AIza-test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider details", {
      status: 404,
    })));

    await expect(generateGeminiJson({
      modelName: "gemini-3.5-flash-lite",
      systemInstruction: "Return JSON.",
      prompt: "Respond with JSON.",
    })).rejects.toMatchObject<Partial<AiProviderError>>({
      status: 404,
      details: "http_404",
      message: expect.stringContaining("configured model or API endpoint"),
    });
  });
});

describe("Makenna AI in-house provider", () => {
  it("resolves the in-house provider and its default assistant model", () => {
    vi.stubEnv("AI_PROVIDER", "makenna");
    vi.stubEnv("MAKENNA_AI_MODEL", "");

    expect(resolveAiModelName()).toBe("makenna-tutor-1b");
  });

  it("calls the in-house assistant backend in JSON object mode and parses the tutor answer", async () => {
    vi.stubEnv("AI_PROVIDER", "makenna");
    vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-key-123");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "{\"answer\":\"Fractions are parts of a whole.\"}" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateMakennaAiJson<{ answer: string }>({
      modelName: "makenna-tutor-1b",
      systemInstruction: "Return JSON.",
      prompt: "What is a fraction?",
      temperature: 0.4,
      maxOutputTokens: 1100,
      responseSchema: { type: "OBJECT", properties: { answer: { type: "STRING" } }, required: ["answer"] },
    });

    expect(result.data).toEqual({ answer: "Fractions are parts of a whole." });
    expect(result.provider).toBe("makenna");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toContain("/api/makenna/chat/completions");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("makenna-tutor-1b");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0].role).toBe("system");
  });

  it("rejects tutor requests when the in-house assistant backend key is missing", async () => {
    vi.stubEnv("AI_PROVIDER", "makenna");
    vi.stubEnv("MAKENNA_AI_API_KEY", "");

    await expect(
      generateMakennaAiJson({ modelName: "makenna-tutor-1b", systemInstruction: "Return JSON.", prompt: "Respond with JSON." }),
    ).rejects.toMatchObject<Partial<AiProviderError>>({
      code: "not_configured",
      message: expect.stringContaining("MAKENNA_AI_API_KEY"),
    });
  });

  describe("AI provider fallback", () => {
    const request = {
      modelName: "makenna-tutor-1b",
      systemInstruction: "Return JSON.",
      prompt: "Respond with JSON.",
    };

    it("falls back from a retryable Makenna failure to a configured provider", async () => {
      vi.stubEnv("AI_PROVIDER", "makenna");
      vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-primary-key");
      vi.stubEnv("GROQ_API_KEY", "gsk-groq-backup-key");
      vi.stubEnv("GROQ_MODEL", "");
      vi.stubEnv("GEMINI_API_KEY", "");
      const fetchMock = vi.fn()
        .mockResolvedValueOnce(new Response("upstream private body", { status: 503 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({
          choices: [{ message: { content: "{\"ok\":true}" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 4, completion_tokens: 3, total_tokens: 7 },
        })));
      vi.stubGlobal("fetch", fetchMock);

      const result = await generateAiJson<{ ok: boolean }>(request);

      expect(result.data).toEqual({ ok: true });
      expect(result.provider).toBe("groq");
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/makenna/chat/completions");
      expect(String(fetchMock.mock.calls[1]?.[0])).toContain("api.groq.com");
      const [, fallbackInit] = fetchMock.mock.calls[1] as [string, RequestInit];
      expect(JSON.parse(String(fallbackInit.body)).model).toBe("openai/gpt-oss-120b");
    });

    it("does not fall back for permanent errors and attributes safe diagnostics", async () => {
      vi.stubEnv("AI_PROVIDER", "makenna");
      vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-primary-key");
      vi.stubEnv("GROQ_API_KEY", "gsk-groq-backup-key");
      vi.stubEnv("GEMINI_API_KEY", "");
      const fetchMock = vi.fn().mockResolvedValue(new Response("private provider body", { status: 404 }));
      vi.stubGlobal("fetch", fetchMock);

      await expect(generateAiJson(request)).rejects.toMatchObject<Partial<AiProviderError>>({
        provider: "makenna",
        modelName: "makenna-tutor-1b",
        status: 404,
        details: "http_404",
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("does not use a backup with a mismatched credential", async () => {
      vi.stubEnv("AI_PROVIDER", "makenna");
      vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-primary-key");
      vi.stubEnv("GROQ_API_KEY", "AIza-this-is-not-a-groq-key");
      vi.stubEnv("GEMINI_API_KEY", "");
      const fetchMock = vi.fn().mockResolvedValue(new Response("upstream private body", { status: 503 }));
      vi.stubGlobal("fetch", fetchMock);

      await expect(generateAiJson(request)).rejects.toMatchObject<Partial<AiProviderError>>({
        provider: "makenna",
        status: 503,
        details: "http_503",
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
