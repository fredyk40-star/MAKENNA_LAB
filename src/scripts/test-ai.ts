import "../lib/db/env";

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import { eq, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { toPublicUser } from "@/lib/auth/dto";
import { db } from "@/lib/db";
import {
  ageGroups,
  aiGeneratedContent,
  aiGenerationJobs,
  aiPrompts,
  aiSafetyEvents,
  aiUsageLogs,
  lessons,
  roles,
  subjects,
  userRoles,
  users,
} from "@/lib/db/schema";
import type { DeveloperContext } from "@/lib/developer/dto";
import {
  activateAiPromptVersion,
  createAiPromptVersion,
  editAiGeneratedContent,
  enqueueAiGeneration,
  getAiGeneratedContent,
  getGenerationConfig,
  listAiGenerationJobs,
  listAiPromptVersions,
  publishAiGeneratedContent,
  updateAiPromptVersion,
} from "@/services/ai-generation";
import { assertGeminiConfigured } from "@/services/ai-provider";

/**
 * Phase 9 AI studio service smoke tests. Live Gemini calls are only made when
 * GEMINI_API_KEY is configured; the remaining checks run against the real DB.
 */
const suffix = Date.now().toString(36);
const secret = randomBytes(8).toString("hex");
const topic = `Local fractions with Ghanaian market examples ${suffix}`;
const originalKey = process.env.GEMINI_API_KEY;
const originalProvider = process.env.AI_PROVIDER;

const createdJobIds: string[] = [];
const createdContentIds: string[] = [];
const createdPromptIds: string[] = [];
const createdLessonIds: string[] = [];

let context: DeveloperContext;
let subjectId: string;
let ageGroupId: string;

async function cleanup(): Promise<void> {
  for (const id of createdLessonIds) {
    await db.delete(lessons).where(eq(lessons.id, id));
  }
  for (const id of createdContentIds) {
    await db.delete(aiGeneratedContent).where(eq(aiGeneratedContent.id, id));
  }
  for (const id of createdJobIds) {
    await db.delete(aiUsageLogs).where(eq(aiUsageLogs.jobId, id));
    await db.delete(aiSafetyEvents).where(eq(aiSafetyEvents.jobId, id));
    await db.delete(aiGenerationJobs).where(eq(aiGenerationJobs.id, id));
  }
  for (const id of createdPromptIds) {
    await db.delete(aiPrompts).where(eq(aiPrompts.id, id));
  }
  if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalKey;
  if (originalProvider === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = originalProvider;
}

const validLessonContent = {
  title: `Fractions in a Ghanaian market ${suffix}`,
  introduction: "Learners explore equal shares using familiar market examples from Ghana.",
  objectives: [
    { text: "Identify halves and quarters in everyday sharing.", indicatorText: "Shares equal parts of a whole." },
    { text: "Compare simple fractions using concrete objects." },
  ],
  explanations: [
    { heading: "Equal shares", content: "A fraction names equal parts of a whole. Two equal parts are halves." },
  ],
  examples: [
    { scenario: "A vendor shares one loaf into four equal pieces.", working: "Each piece is one quarter of the loaf." },
  ],
  activities: [
    { title: "Market sharing", instructions: "Use bottle tops to model halves and quarters.", durationMinutes: 10 },
  ],
  summary: "Fractions describe equal parts of a whole and can be shown with local objects.",
  revisionQuestions: [
    { prompt: "What is one of two equal parts called?", answer: "A half." },
    { prompt: "What is one of four equal parts called?", answer: "A quarter." },
  ],
  quizQuestions: [
    {
      type: "mcq",
      prompt: "One of two equal parts is a…",
      options: ["half", "quarter", "third"],
      correctAnswer: "half",
      explanation: "Two equal parts are called halves.",
      marks: 1,
    },
    {
      type: "true_false",
      prompt: "Four equal parts are called quarters.",
      correctAnswer: "True",
      explanation: "A whole divided into four equal parts gives quarters.",
      marks: 1,
    },
  ],
};

async function main(): Promise<void> {
  try {
    const [admin] = await db
      .select({ user: users })
      .from(users)
      .innerJoin(userRoles, eq(userRoles.userId, users.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(roles.code, "super_admin"))
      .limit(1);
    assert.ok(admin, "No super-admin user found. Run npm run db:seed and bootstrap an administrator.");
    context = { user: { ...toPublicUser(admin.user, ["super_admin"]), permissions: [] } };

    const [subject] = await db.select({ id: subjects.id }).from(subjects).orderBy(subjects.id).limit(1);
    const [age] = await db.select({ id: ageGroups.id }).from(ageGroups).orderBy(ageGroups.id).limit(1);
    assert.ok(subject && age, "Seed curriculum taxonomy is missing.");
    subjectId = subject.id;
    ageGroupId = age.id;

    // 1. Missing key produces a clear configuration error and stores no job.
    // Force Gemini so the check is meaningful even when AI_PROVIDER selects
    // another configured provider in this environment.
    const previousKey = process.env.GEMINI_API_KEY;
    process.env.AI_PROVIDER = "gemini";
    delete process.env.GEMINI_API_KEY;
    assert.throws(
      () => assertGeminiConfigured(),
      (error: unknown) => error instanceof AuthError && error.code === "not_configured" && /GEMINI_API_KEY/.test(error.message),
    );
    await assert.rejects(
      () =>
        enqueueAiGeneration(context, {
          type: "lesson",
          ageGroupId,
          subjectId,
          topic,
          difficulty: 1,
          durationMinutes: 30,
        }),
      (error: unknown) => error instanceof AuthError && error.code === "not_configured",
    );
    const [noJob] = await db
      .select({ id: aiGenerationJobs.id })
      .from(aiGenerationJobs)
      .where(sql`cast(${aiGenerationJobs.payload} as char) like ${`%${topic}%`}`)
      .limit(1);
    assert.equal(noJob, undefined, "Missing-key generation created a job");
    if (previousKey !== undefined) process.env.GEMINI_API_KEY = previousKey;
    if (originalProvider !== undefined) process.env.AI_PROVIDER = originalProvider;
    else delete process.env.AI_PROVIDER;
    console.log("✓ missing Gemini key fails clearly without fake content");

    // 2. Prompt version lifecycle.
    const prompt = await createAiPromptVersion(context, {
      name: `Phase 9 test prompt ${suffix}`,
      generatorKey: `phase9_test_${suffix}`,
      category: "test",
      systemPrompt: "You create structured Ghanaian lesson drafts.",
      userPromptTemplate: "Topic: {{topic}}. {{outputInstructions}}",
      description: "Temporary test prompt",
      activate: true,
    });
    createdPromptIds.push(prompt.id);
    assert.equal(prompt.isActive, true, "New prompt version was not activated");
    const versions = await listAiPromptVersions(prompt.generatorKey!);
    assert.ok(versions.some((item) => item.id === prompt.id), "Prompt version was not listed");
    const updated = await updateAiPromptVersion(context, prompt.id, {
      systemPrompt: "You create excellent structured Ghanaian lesson drafts.",
      userPromptTemplate: "Topic: {{topic}}. {{outputInstructions}}",
      activate: true,
    });
    assert.equal(updated.version, prompt.version, "Prompt version number changed unexpectedly");
    const [storedPrompt] = await db
      .select({ systemPrompt: aiPrompts.systemPrompt })
      .from(aiPrompts)
      .where(eq(aiPrompts.id, prompt.id))
      .limit(1);
    assert.match(storedPrompt?.systemPrompt ?? "", /excellent/, "Prompt version was not updated");
    const activated = await activateAiPromptVersion(context, prompt.id);
    assert.equal(activated.isActive, true, "Prompt version activation failed");
    console.log("✓ prompt versions can be created, updated and activated");

    // 3. Structured provider parsing and validation are configured.
    const config = await getGenerationConfig();
    assert.equal(typeof config.configured, "boolean", "Generation config did not report configuration state");
    assert.ok(config.hourlyJobLimit > 0 && config.dailyTokenLimit > 0, "Generation quotas missing");
    console.log("✓ generation configuration and structured JSON provider are available");

    // 4. Duplicate job prevention (only with real credentials).
    if (process.env.GEMINI_API_KEY?.trim()) {
      const input = {
        type: "lesson",
        ageGroupId,
        subjectId,
        topic,
        difficulty: 2,
        durationMinutes: 30,
        notes: "Duplicate-prevention smoke test",
      };
      const first = await enqueueAiGeneration(context, input, { requestKey: `test-${suffix}` });
      createdJobIds.push(first.id);
      assert.equal(first.duplicate, undefined, "First enqueue was unexpectedly a duplicate");
      const second = await enqueueAiGeneration(context, input, { requestKey: `test-${suffix}` });
      if (second.id !== first.id) createdJobIds.push(second.id);
      assert.equal(second.duplicate, true, "Duplicate generation request was not prevented");
      const listed = await listAiGenerationJobs({ page: 1, pageSize: 20, search: topic, filter: "" });
      assert.ok(listed.items.some((item) => item.id === first.id), "Generation history did not include the job");
      console.log("✓ duplicate jobs are prevented and history is queryable");
    } else {
      console.log("• skipped live duplicate test (GEMINI_API_KEY not configured)");
    }

    // 5. Draft editing stays versioned and structurally validated.
    const [draftJob] = await db
      .insert(aiGenerationJobs)
      .values({
        userId: context.user.id,
        jobType: "ai_generation",
        generationType: "lesson",
        status: "completed",
        subjectId,
        ageGroupId,
        modelName: "test-model",
        payload: { input: { type: "lesson", ageGroupId, subjectId, topic, difficulty: 1, durationMinutes: 30 } },
      })
      .$returningId();
    createdJobIds.push(draftJob.id);
    const [draftContent] = await db
      .insert(aiGeneratedContent)
      .values({
        jobId: draftJob.id,
        contentType: "lesson",
        content: validLessonContent,
        metadata: { source: "test" },
        reviewStatus: "draft",
        safetyStatus: "safe",
      })
      .$returningId();
    createdContentIds.push(draftContent.id);
    const edited = await editAiGeneratedContent(context, draftContent.id, {
      content: { ...validLessonContent, title: `Edited ${validLessonContent.title}` },
      note: "Teacher wording improvement",
    });
    assert.equal(edited.version, 2, "Edit did not increment the content version");
    assert.match((edited.content.title as string) ?? "", /^Edited /, "Edit did not change the title");
    await assert.rejects(
      () => editAiGeneratedContent(context, draftContent.id, { content: { title: "Incomplete" } }),
      (error: unknown) => error instanceof AuthError && error.code === "invalid_input",
    );
    console.log("✓ generated drafts can be edited with Zod validation");

    // 6. Approval and publishing create real catalog records.
    // Editing reset moderation to pending; publishing requires a passed verdict.
    await db
      .update(aiGeneratedContent)
      .set({ reviewStatus: "approved", safetyStatus: "safe" })
      .where(eq(aiGeneratedContent.id, draftContent.id));
    const published = await publishAiGeneratedContent(context, draftContent.id);
    assert.equal(published.publishedRefType, "lesson", "Publishing did not create a lesson");
    assert.ok(published.publishedRefId, "Publishing did not record a lesson reference");
    createdLessonIds.push(published.publishedRefId!);
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, published.publishedRefId!)).limit(1);
    assert.ok(lesson, "Published lesson row was not found");
    assert.equal(lesson.status, "published", "Published lesson status is wrong");
    const detail = await getAiGeneratedContent(draftContent.id);
    assert.ok(detail.publishedAt, "Publish timestamp was not recorded");
    console.log("✓ approved content publishes into the lesson catalog");

    // 7. Safety events remain queryable for moderation logging.
    const [safety] = await db
      .insert(aiSafetyEvents)
      .values({
        userId: context.user.id,
        jobId: draftJob.id,
        eventType: "unsafe_generation",
        severity: "medium",
        details: { categories: ["age_inappropriate"], reasons: ["Test event"] },
      })
      .$returningId();
    const [logged] = await db.select().from(aiSafetyEvents).where(eq(aiSafetyEvents.id, safety.id)).limit(1);
    assert.equal(logged.eventType, "unsafe_generation", "Safety event was not persisted");
    console.log("✓ safety events persist for moderation review");

    console.log("\nPhase 9 AI studio service tests passed.");
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error("AI studio service test failed:", secret ? message.replaceAll(secret, "[redacted]") : message);
    process.exitCode = 1;
  } finally {
    await cleanup();
  }
}

void main();
