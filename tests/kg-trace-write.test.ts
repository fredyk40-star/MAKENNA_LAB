import { describe, expect, it } from "vitest";

import { KG_LEVELS } from "@/lib/kg/curriculum";
import {
  buildTraceWriteSession,
  evaluateTraceStroke,
  toSvgPoints,
  traceWriteTopicIndexes,
} from "@/lib/kg/trace-write";

describe("KG Trace & Write sessions", () => {
  it("builds deterministic level-specific sessions", () => {
    const first = buildTraceWriteSession("kg1", "language-literacy", 3);
    const second = buildTraceWriteSession("kg1", "language-literacy", 3);
    expect(first).not.toBeNull();
    expect(first).toEqual(second);
    expect(first!.title).toBe(`Trace & Write · ${KG_LEVELS.kg1.areas[0]!.topics[3]}`);
    expect(first!.items.map((item) => item.label)).toContain("Standing line");

    const kg2 = buildTraceWriteSession("kg2", "language-literacy", 8);
    expect(kg2?.items.map((item) => item.label)).toContain("Word sun");
    expect(buildTraceWriteSession("kg2", "language-literacy", 3)).toBeNull();
  });

  it("returns null for unknown or unready topics", () => {
    expect(buildTraceWriteSession("kg1", "missing", 0)).toBeNull();
    expect(buildTraceWriteSession("kg1", "language-literacy", -1)).toBeNull();
    expect(buildTraceWriteSession("kg1", "language-literacy", 999)).toBeNull();
  });

  it("keeps guides unique, bounded and linkable", () => {
    for (const level of Object.values(KG_LEVELS)) {
      for (const area of level.areas) {
        for (const index of traceWriteTopicIndexes(level.id, area.id)) {
          const session = buildTraceWriteSession(level.id, area.id, index);
          expect(session).not.toBeNull();
          const itemIds = session!.items.map((item) => item.id);
          expect(new Set(itemIds).size).toBe(itemIds.length);
          for (const item of session!.items) {
            expect(item.strokes.length).toBeGreaterThan(0);
            const strokeIds = item.strokes.map((stroke) => stroke.id);
            expect(new Set(strokeIds).size).toBe(strokeIds.length);
            for (const stroke of item.strokes) {
              expect(stroke.points.length).toBeGreaterThanOrEqual(2);
              for (const point of stroke.points) {
                expect(point.x).toBeGreaterThanOrEqual(0);
                expect(point.x).toBeLessThanOrEqual(100);
                expect(point.y).toBeGreaterThanOrEqual(0);
                expect(point.y).toBeLessThanOrEqual(100);
              }
            }
          }
        }
      }
    }
  });
});

describe("KG trace evaluation", () => {
  it("accepts a stroke that follows the guide", () => {
    const guide = [
      { x: 10, y: 50 },
      { x: 90, y: 50 },
    ];
    const drawn = Array.from({ length: 17 }, (_, index) => ({ x: 10 + index * 5, y: 51 }));
    const result = evaluateTraceStroke(guide, drawn);
    expect(result.passed).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(85);
  });

  it("rejects short, distant and empty strokes", () => {
    const guide = [
      { x: 10, y: 50 },
      { x: 90, y: 50 },
    ];
    expect(evaluateTraceStroke(guide, [{ x: 10, y: 50 }]).passed).toBe(false);
    expect(evaluateTraceStroke(guide, [{ x: 10, y: 10 }, { x: 90, y: 10 }]).passed).toBe(false);
    expect(evaluateTraceStroke(guide, []).score).toBe(0);
  });

  it("formats SVG polyline points", () => {
    expect(toSvgPoints([{ x: 1.25, y: 2 }, { x: 3, y: 4.5 }])).toBe("1.3,2.0 3.0,4.5");
  });
});
