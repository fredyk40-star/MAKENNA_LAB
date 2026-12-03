import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentChildId } from "@/lib/auth/child-session";
import {
  getLetterClassification,
  isLetterMastered,
  LETTER_MASTERY_FLAGS,
  LETTER_MASTERY_STAGES,
  MASTERY_TRACE_PASSING_SCORE,
  normalizeMasteryAnswer,
  type LetterMasteryStage,
} from "@/lib/child/letter-mastery";
import { db } from "@/lib/db";
import { childRewards, learningProgress, letters } from "@/lib/db/schema/alphabet";
import { touchStreak } from "@/services/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("stage", [
  z.object({
    letterId: z.string().min(1).max(36),
    stage: z.literal("recognition"),
    answer: z.string().max(20),
  }),
  ...(["trace_uppercase", "trace_lowercase", "write_uppercase", "write_lowercase"] as const).map(
    (stage) => z.object({
      letterId: z.string().min(1).max(36),
      stage: z.literal(stage),
      score: z.number().int().min(0).max(100),
    }),
  ),
  z.object({
    letterId: z.string().min(1).max(36),
    stage: z.literal("pronounce"),
    transcripts: z.array(z.string().max(100)).length(2),
    adultConfirmed: z.boolean(),
  }),
  z.object({
    letterId: z.string().min(1).max(36),
    stage: z.literal("quiz"),
    answers: z.object({
      lowercase: z.string().max(1),
      classification: z.enum(["vowel", "consonant", "sometimes-vowel"]),
      exampleWord: z.string().min(1).max(60),
    }),
  }),
]);

function priorStageFlags(stage: LetterMasteryStage): number {
  const stageIndex = LETTER_MASTERY_STAGES.indexOf(stage);
  return LETTER_MASTERY_STAGES
    .slice(0, stageIndex)
    .reduce((flags, prior) => flags | LETTER_MASTERY_FLAGS[prior], 0);
}

function invalid(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: { code: "validation", message } }, { status });
}

export async function POST(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return invalid("A valid JSON body is required.");
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return invalid("The learning step is not valid.");
  const submission = parsed.data;

  const [allLetters, childProgress] = await Promise.all([
    db.select().from(letters).orderBy(letters.sortOrder),
    db.select().from(learningProgress).where(eq(learningProgress.childId, childId)),
  ]);
  const letter = allLetters.find((item) => item.id === submission.letterId);
  if (!letter) {
    return NextResponse.json(
      { ok: false, error: { code: "not_found", message: "This letter is no longer available." } },
      { status: 404 },
    );
  }

  const progressByLetter = new Map(childProgress.map((item) => [item.letterId, item.completedFlags]));
  const currentFlags = progressByLetter.get(letter.id) ?? 0;
  const letterIndex = allLetters.findIndex((item) => item.id === letter.id);
  const nextLetterIndex = allLetters.findIndex(
    (item) => !isLetterMastered(progressByLetter.get(item.id) ?? 0),
  );
  if (
    nextLetterIndex >= 0
    && letterIndex > nextLetterIndex
    && !isLetterMastered(currentFlags)
  ) {
    return invalid("Finish the current letter before starting another one.", 409);
  }

  const stage = submission.stage;
  const stageFlag = LETTER_MASTERY_FLAGS[stage];
  if ((currentFlags & stageFlag) !== 0) {
    return NextResponse.json({ ok: true, completedFlags: currentFlags, alreadyComplete: true });
  }
  if ((currentFlags & priorStageFlags(stage)) !== priorStageFlags(stage)) {
    return invalid("Complete the previous learning step first.", 409);
  }

  if (submission.stage === "recognition" && submission.answer !== letter.lowercase) {
    return invalid("Choose the matching lowercase letter.");
  }
  if (
    (submission.stage === "trace_uppercase"
      || submission.stage === "trace_lowercase"
      || submission.stage === "write_uppercase"
      || submission.stage === "write_lowercase")
    && submission.score < MASTERY_TRACE_PASSING_SCORE
  ) {
    return invalid("Trace closer to the guide and try again.");
  }
  if (submission.stage === "pronounce") {
    const [letterName, exampleWord] = submission.transcripts;
    const speechMatches =
      normalizeMasteryAnswer(letterName ?? "") === normalizeMasteryAnswer(letter.name)
      && exampleWord?.trim().toLocaleLowerCase("en-GB").startsWith(letter.lowercase);
    if (!speechMatches && !submission.adultConfirmed) {
      return invalid("Say the letter name and an example word, or ask an adult to confirm.");
    }
  }
  if (submission.stage === "quiz") {
    const classification = getLetterClassification(letter.uppercase);
    const answersMatch =
      submission.answers.lowercase === letter.lowercase
      && submission.answers.classification === classification
      && normalizeMasteryAnswer(submission.answers.exampleWord).startsWith(letter.lowercase);
    if (!answersMatch) return invalid("Check your answers and try again.");
  }

  const nextFlags = currentFlags | stageFlag;
  const now = new Date();
  const existing = childProgress.find((item) => item.letterId === letter.id);
  if (existing) {
    await db
      .update(learningProgress)
      .set({
        completedFlags: nextFlags,
        pointsEarned: existing.pointsEarned + 1,
        lastActivityAt: now,
      })
      .where(and(eq(learningProgress.id, existing.id), eq(learningProgress.childId, childId)));
  } else {
    await db.insert(learningProgress).values({
      childId,
      letterId: letter.id,
      completedFlags: nextFlags,
      pointsEarned: 1,
      lastActivityAt: now,
    });
  }

  await touchStreak(childId);
  const alphabetComplete = allLetters.every((item) =>
    isLetterMastered(item.id === letter.id ? nextFlags : progressByLetter.get(item.id) ?? 0),
  );
  if (alphabetComplete) {
    const existingReward = await db
      .select({ id: childRewards.id })
      .from(childRewards)
      .where(and(
        eq(childRewards.childId, childId),
        eq(childRewards.rewardKey, "alphabet_mastery_path_completed"),
      ));
    if (existingReward.length === 0) {
      await db.insert(childRewards).values({
        childId,
        rewardKey: "alphabet_mastery_path_completed",
        earnedAt: now,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    completedFlags: nextFlags,
    mastered: isLetterMastered(nextFlags),
    alphabetComplete,
  });
}
