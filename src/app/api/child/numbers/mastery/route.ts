import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentChildId } from "@/lib/auth/child-session";
import { numberToWords } from "@/lib/child-numbers";
import {
  CORE_NUMBER_SEQUENCE,
  isCoreNumberMastered,
  isNumberMasteryStageComplete,
  MASTERY_TRACE_PASSING_SCORE,
  NUMBER_MASTERY_STAGES,
  numberMasteryActivityKey,
  type NumberMasteryStage,
} from "@/lib/child/number-mastery";
import { normalizeMasteryAnswer } from "@/lib/child/letter-mastery";
import { listChildNumberProgress, recordChildNumberActivity } from "@/services/numbers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("stage", [
  z.object({
    number: z.number().int().min(0).max(20),
    stage: z.literal("recognition"),
    answer: z.number().int().min(0).max(20),
  }),
  z.object({
    number: z.number().int().min(0).max(20),
    stage: z.enum(["trace", "write"]),
    score: z.number().int().min(0).max(100),
  }),
  z.object({
    number: z.number().int().min(0).max(20),
    stage: z.literal("speak"),
    transcript: z.string().max(100),
    adultConfirmed: z.boolean(),
  }),
  z.object({
    number: z.number().int().min(0).max(20),
    stage: z.literal("quiz"),
    answers: z.object({
      count: z.number().int().min(0).max(20),
      word: z.string().max(80),
    }),
  }),
]);

function previousStageKeys(stage: NumberMasteryStage): NumberMasteryStage[] {
  const stageIndex = NUMBER_MASTERY_STAGES.indexOf(stage);
  return NUMBER_MASTERY_STAGES.slice(0, stageIndex);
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
  const { number, stage } = submission;
  const progress = await listChildNumberProgress(childId);
  if (number > 0 && !isCoreNumberMastered(progress, number - 1)) {
    return invalid("Finish the previous number before starting this one.", 409);
  }
  if (isNumberMasteryStageComplete(progress, number, stage)) {
    return NextResponse.json({ ok: true, alreadyComplete: true });
  }
  if (previousStageKeys(stage).some(
    (previous) => !isNumberMasteryStageComplete(progress, number, previous),
  )) {
    return invalid("Complete the previous learning step first.", 409);
  }

  if (submission.stage === "recognition" && submission.answer !== number) {
    return invalid("Choose the matching number.");
  }
  if (
    (submission.stage === "trace" || submission.stage === "write")
    && submission.score < MASTERY_TRACE_PASSING_SCORE
  ) {
    return invalid("Trace closer to the guide and try again.");
  }
  if (
    submission.stage === "speak"
    && !submission.adultConfirmed
    && normalizeMasteryAnswer(submission.transcript) !== normalizeMasteryAnswer(numberToWords(number))
  ) {
    return invalid("Say the number name again, or ask an adult to confirm.");
  }
  if (
    submission.stage === "quiz"
    && (
      submission.answers.count !== number
      || normalizeMasteryAnswer(submission.answers.word) !== normalizeMasteryAnswer(numberToWords(number))
    )
  ) {
    return invalid("Check your answers and try again.");
  }

  await recordChildNumberActivity(childId, numberMasteryActivityKey(number, stage), 0);
  if (stage === "quiz") {
    await recordChildNumberActivity(childId, `learn-number-${number}`, 0);
  }

  const updatedProgress = await listChildNumberProgress(childId);
  return NextResponse.json({
    ok: true,
    number,
    stage,
    nextNumber: CORE_NUMBER_SEQUENCE.find((candidate) =>
      !isCoreNumberMastered(updatedProgress, candidate),
    ) ?? null,
  });
}
