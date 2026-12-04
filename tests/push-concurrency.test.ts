import { describe, expect, it } from "vitest";

import { runWithConcurrency } from "@/lib/notifications/concurrency";

describe("runWithConcurrency", () => {
  it("returns results in the original order", async () => {
    const results = await runWithConcurrency([1, 2, 3, 4], 2, async (item) => item * 10);
    expect(results).toEqual([10, 20, 30, 40]);
  });

  it("never exceeds the concurrency limit", async () => {
    let inFlight = 0;
    let peak = 0;
    await runWithConcurrency(Array.from({ length: 25 }, (_, index) => index), 5, async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return true;
    });
    expect(peak).toBeLessThanOrEqual(5);
    expect(peak).toBeGreaterThan(1);
  });

  it("handles an empty list and a single item", async () => {
    expect(await runWithConcurrency([], 10, async () => 1)).toEqual([]);
    expect(await runWithConcurrency(["a"], 10, async (item) => item.toUpperCase())).toEqual(["A"]);
  });

  it("coerces invalid or oversized limits to a useful value", async () => {
    const results = await runWithConcurrency([1, 2, 3], 0, async (item) => item);
    expect(results).toEqual([1, 2, 3]);
    const wide = await runWithConcurrency([1, 2, 3], 1000, async (item) => item);
    expect(wide).toEqual([1, 2, 3]);
  });
});
