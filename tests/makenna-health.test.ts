import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/developer/context", () => ({
  requireDeveloperApi: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/auth/api", () => ({
  authErrorResponse: vi.fn(),
}));
vi.mock("@/services/ai-provider", () => ({
  resolveMakennaBackendProvider: vi.fn(),
}));
vi.mock("server-only", () => ({}));

import { resolveMakennaBackendProvider } from "@/services/ai-provider";
import { GET } from "@/app/api/developer/makenna/health/route";

const resolveMakennaBackendProviderMock = vi.mocked(resolveMakennaBackendProvider);

describe("Developer Makenna AI backend health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("MAKENNA_AI_API_KEY", "makenna-key-123");
    vi.stubEnv("MAKENNA_AI_BACKEND_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "AIza-test-key");
    resolveMakennaBackendProviderMock.mockReturnValue("gemini");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports ok when the backend key and underlying provider key are set", async () => {
    const response = await GET(new Request("http://localhost/api/developer/makenna/health"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      backend: "makenna",
      provider: "gemini",
      status: "ok",
    });
  });

  it("reports not_configured when the underlying provider key is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await GET(new Request("http://localhost/api/developer/makenna/health"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      backend: "makenna",
      provider: "gemini",
      status: "not_configured",
    });
  });
});
