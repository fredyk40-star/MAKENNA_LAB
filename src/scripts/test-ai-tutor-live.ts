import "../lib/db/env";

import assert from "node:assert/strict";

import {
  buildTutorSystemPrompt,
  buildTutorUserPrompt,
  classifyTutorIntent,
  tutorAgeBand,
} from "@/lib/ai/tutor-persona";
import { AuthError } from "@/lib/auth/errors";
import { ageGroupForAge } from "@/lib/parent/age";
import type { StudentIdentity } from "@/lib/student/dto";
import {
  generateAiJson,
  isAiConfigured,
  redactAiSecrets,
  resolveAiModelName,
  resolveAiProvider,
  type GeminiResponseSchema,
} from "@/services/ai-provider";
import { tutorOutputSchema } from "@/lib/validation/ai-tutor";

/**
 * Live provider checks for the age-banded tutor (Gemini or Groq, whichever
 * AI_PROVIDER selects). Explicitly opt in with `npm run test:ai-tutor:live`;
 * the key is never printed or sent to the console.
 */
const AGES = [6, 10, 14] as const;
const BASE_PROMPT = "You are Makenna AI, a helpful tutor for Ghanaian learners.";

const tutorResponseSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    answer: { type: "STRING", description: "The age-appropriate tutor answer." },
    hint: { type: "STRING", description: "A short hint shown before the answer." },
    sourcesUsed: { type: "ARRAY", items: { type: "STRING" } },
    followUps: { type: "ARRAY", items: { type: "STRING" } },
    outOfScope: { type: "BOOLEAN" },
  },
  required: ["answer", "sourcesUsed", "followUps", "outOfScope"],
};

function redact(message: string): string {
  let cleaned = redactAiSecrets(message);
  cleaned = cleaned.replace(/AIza[0-9A-Za-z_-]{10,}|AQ\.[0-9A-Za-z_-]{10,}|gsk_[0-9A-Za-z]{10,}/g, "[redacted]");
  return cleaned;
}

function simulatedIdentity(ageYears: number): StudentIdentity {
  return {
    id: `tutor-live-test-${ageYears}`,
    firstName: "Sample",
    lastName: null,
    username: `tutor_live_${ageYears}`,
    ageYears,
    ageGroup: ageGroupForAge(ageYears),
    avatarId: "emerald",
    schoolClass: ageYears <= 7 ? "Basic 2" : ageYears <= 11 ? "Basic 5" : "JHS 1",
    classId: null,
    educationLevelId: null,
    learningInterests: ["maths"],
    consentVersion: "1.0",
    permissions: {
      lessonsEnabled: true,
      quizzesEnabled: true,
      gamesEnabled: true,
      aiTutorEnabled: true,
    },
    eligibility: { minAge: 5, maxAge: 15 },
  };
}

async function main(): Promise<void> {
  if (!isAiConfigured()) {
    const missingKey =
      resolveAiProvider() === "makenna" ? "MAKENNA_AI_API_KEY" : resolveAiProvider() === "groq" ? "GROQ_API_KEY" : "GEMINI_API_KEY";
    console.log(`• skipped live AI tutor test: ${missingKey} is not configured`);
    return;
  }

  const answerLengths: number[] = [];
  try {
    for (const age of AGES) {
      const message = "What is one half? Give me a short answer.";
      const intent = classifyTutorIntent(message);
      const systemInstruction = buildTutorSystemPrompt({
        identity: simulatedIdentity(age),
        sources: [],
        intent,
        basePrompt: BASE_PROMPT,
      });
      const prompt = buildTutorUserPrompt({ message, intent, sources: [] });

      const result = await generateAiJson({
        modelName: resolveAiModelName(),
        systemInstruction,
        prompt,
        temperature: 0,
        maxOutputTokens: 700,
        timeoutMs: 20_000,
        responseSchema: tutorResponseSchema,
      });

      const parsed = tutorOutputSchema.safeParse(result.data);
      assert.ok(parsed.success, `Age ${age}: ${result.provider} output did not match the tutor response schema`);
      assert.ok(parsed.data.answer.trim().length > 0, `Age ${age}: ${result.provider} returned an empty tutor answer`);
      assert.ok(Array.isArray(parsed.data.sourcesUsed), `Age ${age}: sourcesUsed was not an array`);
      answerLengths.push(parsed.data.answer.length);
      console.log(`✓ age ${age} (${tutorAgeBand(age)}): structured tutor answer validated`);
    }

    const [young, middle, older] = answerLengths;
    assert.ok(
      older! > young!,
      "12-15 answers should be longer than 5-7 answers",
    );
    assert.ok(
      middle! >= young! - 20,
      "8-11 answers should not be much shorter than 5-7 answers",
    );
    assert.ok(
      older! >= middle! - 20,
      "12-15 answers should not be much shorter than 8-11 answers",
    );
    console.log("✓ answer length grows roughly with the age band");
    console.log("\nLive AI tutor tests passed.");
  } catch (error) {
    if (error instanceof AuthError && error.code === "not_configured") {
      console.log("• skipped live AI tutor test: no AI provider key is configured");
      return;
    }
    const details = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error("Live AI tutor test failed:", redact(details));
    process.exitCode = 1;
  }
}

void main().then(() => process.exit(process.exitCode ?? 0));
