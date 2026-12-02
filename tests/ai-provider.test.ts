import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  AiProviderError,
  generateGeminiJson,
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
