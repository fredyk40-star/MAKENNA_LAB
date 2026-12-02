import "../lib/db/env";

import assert from "node:assert/strict";

import { z } from "zod";

import { AuthError } from "@/lib/auth/errors";
import { assertGeminiConfigured, generateGeminiJson, isGeminiConfigured } from "@/services/ai-provider";

/**
 * Minimal live Gemini smoke test. Run explicitly with `npm run test:ai:live`;
 * it is not part of the default suite so CI never depends on external quota.
 */
async function main(): Promise<void> {
  try {
    assertGeminiConfigured();
    assert.ok(isGeminiConfigured(), "Gemini configuration check disagrees with itself");

    const result = await generateGeminiJson<{ answer: string; valid: boolean }>({
      modelName: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
      systemInstruction:
        "You are a Ghanaian primary-school curriculum checker. Return only the requested JSON object.",
      prompt:
        'Check this simple statement: "One half is one of two equal parts." Return JSON as {"answer":"short confirmation","valid":true}.',
      temperature: 0,
      maxOutputTokens: 1024,
      timeoutMs: 20_000,
    });

    const parsed = z
      .object({ answer: z.string().min(1), valid: z.boolean() })
      .safeParse(result.data);
    assert.ok(parsed.success, "Gemini did not return the expected structured JSON");
    assert.equal(parsed.data.valid, true, "Gemini disagreed with a known-correct statement");
    assert.ok(result.usage.totalTokens > 0, "Gemini usage metadata was missing");
    console.log("✓ live Gemini structured JSON smoke test passed");
  } catch (error) {
    if (error instanceof AuthError && error.code === "not_configured") {
      console.log("• skipped live Gemini smoke test: GEMINI_API_KEY is not configured");
      return;
    }
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error("Live Gemini smoke test failed:", message);
    process.exitCode = 1;
  }
}

void main();
