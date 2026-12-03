export const CORE_NUMBER_SEQUENCE = Array.from({ length: 21 }, (_, number) => number);

export const NUMBER_MASTERY_STAGES = [
  "recognition",
  "trace",
  "write",
  "speak",
  "quiz",
] as const;

export type NumberMasteryStage = (typeof NUMBER_MASTERY_STAGES)[number];

export const MASTERY_TRACE_PASSING_SCORE = 65;

export function numberMasteryActivityKey(number: number, stage: NumberMasteryStage): string {
  return `guided-number-${number}-${stage}`;
}

export function isNumberMasteryStageComplete(
  progress: readonly { activityKey: string; completionCount: number }[],
  number: number,
  stage: NumberMasteryStage,
): boolean {
  return progress.some(
    (item) => item.activityKey === numberMasteryActivityKey(number, stage) && item.completionCount > 0,
  );
}

export function isCoreNumberMastered(
  progress: readonly { activityKey: string; completionCount: number }[],
  number: number,
): boolean {
  return NUMBER_MASTERY_STAGES.every((stage) =>
    isNumberMasteryStageComplete(progress, number, stage),
  );
}

export function getNextCoreNumber(
  progress: readonly { activityKey: string; completionCount: number }[],
): number | undefined {
  return CORE_NUMBER_SEQUENCE.find((number) => !isCoreNumberMastered(progress, number));
}
