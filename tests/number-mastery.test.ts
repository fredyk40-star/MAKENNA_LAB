import { describe, expect, it } from "vitest";

import {
  CORE_NUMBER_SEQUENCE,
  getNextCoreNumber,
  isCoreNumberMastered,
  isNumberMasteryStageComplete,
  NUMBER_MASTERY_STAGES,
  numberMasteryActivityKey,
} from "@/lib/child/number-mastery";

describe("core number mastery progression", () => {
  it("starts at zero and unlocks each next number only after every prior stage", () => {
    const progress: Array<{ activityKey: string; completionCount: number }> = [];
    expect(CORE_NUMBER_SEQUENCE).toEqual(Array.from({ length: 21 }, (_, number) => number));
    expect(getNextCoreNumber(progress)).toBe(0);

    for (const stage of NUMBER_MASTERY_STAGES) {
      progress.push({ activityKey: numberMasteryActivityKey(0, stage), completionCount: 1 });
    }
    expect(isCoreNumberMastered(progress, 0)).toBe(true);
    expect(getNextCoreNumber(progress)).toBe(1);
    expect(isNumberMasteryStageComplete(progress, 1, "recognition")).toBe(false);
  });
});
