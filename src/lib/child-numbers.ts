const smallNumbers = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const tensNames = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

export function numberToWords(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 1000) {
    throw new RangeError("Number name is available for whole numbers from 0 to 1,000.");
  }
  if (value < 20) return smallNumbers[value]!;
  if (value < 100) {
    const tens = Math.floor(value / 10);
    const remainder = value % 10;
    return remainder ? `${tensNames[tens]}-${smallNumbers[remainder]}` : tensNames[tens]!;
  }
  if (value === 1000) return "one thousand";
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  return remainder
    ? `${smallNumbers[hundreds]} hundred and ${numberToWords(remainder)}`
    : `${smallNumbers[hundreds]} hundred`;
}

export type NumberOperation = "addition" | "subtraction";

export function calculateNumberAnswer(
  left: number,
  right: number,
  operation: NumberOperation,
): number {
  return operation === "addition" ? left + right : left - right;
}

export function buildNumberSequence(start: number, step: number, length: number): number[] {
  return Array.from({ length }, (_, index) => start + step * index);
}

export type NumberComparisonSymbol = "<" | "=" | ">";
export type NumberOrderDirection = "ascending" | "descending";

export function getNumberComparisonSymbol(left: number, right: number): NumberComparisonSymbol {
  if (left < right) return "<";
  if (left > right) return ">";
  return "=";
}

export function nextNumberInOrder(
  values: readonly number[],
  completedCount: number,
  direction: NumberOrderDirection,
): number | undefined {
  const sorted = [...values].sort((left, right) =>
    direction === "ascending" ? left - right : right - left,
  );
  return sorted[completedCount];
}

export type NumberProgressActivity =
  | `learn-number-${number}`
  | "count-objects"
  | "number-names"
  | "number-tracing"
  | "number-matching"
  | "compare-numbers"
  | "number-ordering"
  | "number-operations"
  | "number-patterns"
  | "shapes-measurement"
  | "everyday-mathematics"
  | "everyday-money"
  | "everyday-time"
  | "everyday-days"
  | "number-game-bubbles"
  | "number-game-detective"
  | "number-game-ten-frame"
  | "number-game-market"
  | "number-practice-counting"
  | "number-practice-names"
  | "number-practice-operations"
  | "number-practice-shapes"
  | "number-practice-money";

export type NumberRewardKey =
  | "number_explorer_0_10"
  | "counting_champion"
  | "ten_frame_master"
  | "pattern_detective"
  | "cedi_shopper"
  | "maths_star";

export type NumberProgressSummary = {
  activityKey: string;
  completionCount: number;
  totalPoints: number;
};

export function getEligibleNumberRewardKeys(
  progress: readonly NumberProgressSummary[],
): NumberRewardKey[] {
  const progressByKey = new Map(progress.map((item) => [item.activityKey, item]));
  const eligible: NumberRewardKey[] = [];
  const completeCount = (key: string) => progressByKey.get(key)?.completionCount ?? 0;
  const totalPoints = progress.reduce((sum, item) => sum + item.totalPoints, 0);

  if (Array.from({ length: 11 }, (_, number) => `learn-number-${number}`).every((key) => completeCount(key) > 0)) {
    eligible.push("number_explorer_0_10");
  }
  if (completeCount("count-objects") >= 5) eligible.push("counting_champion");
  if (completeCount("number-matching") >= 3) eligible.push("ten_frame_master");
  if (completeCount("number-patterns") >= 5) eligible.push("pattern_detective");
  if (completeCount("everyday-money") >= 3) eligible.push("cedi_shopper");
  if (totalPoints >= 20) eligible.push("maths_star");

  return eligible;
}

export function calculateMoneyTotal(pricesInPesewas: readonly number[]): number {
  return pricesInPesewas.reduce((total, price) => total + price, 0);
}

export function calculateMoneyChange(paidInPesewas: number, costInPesewas: number): number {
  return paidInPesewas - costInPesewas;
}

export function getFollowingWeekday(dayIndex: number): number {
  return (dayIndex + 1) % 7;
}

export async function saveNumberProgress(
  activityKey: NumberProgressActivity,
  score = 100,
): Promise<{ newlyUnlockedBadges: string[] }> {
  const response = await fetch("/api/child/numbers/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ activityKey, score }),
  });
  if (!response.ok) {
    throw new Error("Your progress could not be saved right now.");
  }
  const result = (await response.json()) as { newlyUnlockedBadges?: unknown };
  return {
    newlyUnlockedBadges: Array.isArray(result.newlyUnlockedBadges)
      ? result.newlyUnlockedBadges.filter((key): key is string => typeof key === "string")
      : [],
  };
}
