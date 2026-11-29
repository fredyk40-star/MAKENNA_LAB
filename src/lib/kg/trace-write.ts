import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Trace & Write practice content.
 *
 * This is a local-only practice mode. Strokes are blueprint-derived guides, not
 * published lessons, and no result is written to progress, quizzes or rewards.
 * The browser receives the whole guide because the child needs to see it while
 * drawing; correctness is never submitted to the server.
 */
export type KgTracePoint = { x: number; y: number };
export type KgTraceStroke = { id: string; hint: string; points: KgTracePoint[] };
export type KgTraceItem = {
  id: string;
  label: string;
  glyph: string;
  prompt: string;
  strokes: KgTraceStroke[];
};
export type KgTraceSession = { id: string; title: string; items: KgTraceItem[] };

type PointInput = readonly [x: number, y: number];

function stroke(id: string, hint: string, points: readonly PointInput[]): KgTraceStroke {
  return {
    id,
    hint,
    points: points.map(([x, y]) => ({ x, y })),
  };
}

function item(
  id: string,
  label: string,
  glyph: string,
  prompt: string,
  strokes: KgTraceStroke[],
): KgTraceItem {
  return { id, label, glyph, prompt, strokes };
}

const BANKS: Record<KgLevelId, Record<string, Record<string, KgTraceItem[]>>> = {
  kg1: {
    "language-literacy": {
      "Alphabet recognition A–Z": [
        item("a", "Letter A", "A", "Trace the big letter A.", [
          stroke("a-left", "Slide down the left side.", [[20, 85], [50, 15]]),
          stroke("a-right", "Slide down the right side.", [[50, 15], [80, 85]]),
          stroke("a-cross", "Draw the middle line.", [[30, 60], [70, 60]]),
        ]),
        item("b", "Letter B", "B", "Trace the big letter B.", [
          stroke("b-stem", "Start at the top and go down.", [[25, 15], [25, 85]]),
          stroke("b-top", "Make the small top curve.", [[25, 15], [58, 15], [72, 28], [58, 45], [25, 45]]),
          stroke("b-bottom", "Make the big bottom curve.", [[25, 45], [64, 45], [78, 64], [64, 85], [25, 85]]),
        ]),
        item("c", "Letter C", "C", "Trace the big letter C.", [
          stroke("c-curve", "Start at the top and curl around.", [[78, 22], [55, 14], [30, 26], [22, 50], [30, 74], [55, 86], [78, 78]]),
        ]),
      ],
      "Uppercase and lowercase letters": [
        item("small-a", "Small letter a", "a", "Trace the small letter a.", [
          stroke("small-a-round", "Go around the circle.", [[62, 36], [46, 28], [31, 40], [32, 60], [48, 72], [62, 60], [62, 36]]),
          stroke("small-a-stem", "Draw the little stem.", [[62, 36], [62, 84]]),
        ]),
        item("small-b", "Small letter b", "b", "Trace the small letter b.", [
          stroke("small-b-stem", "Start at the top and go down.", [[30, 15], [30, 85]]),
          stroke("small-b-belly", "Make the round belly.", [[30, 50], [45, 40], [62, 52], [62, 68], [45, 80], [30, 68]]),
        ]),
      ],
      "Pre-writing strokes": [
        item("standing", "Standing line", "|", "Trace the standing line.", [
          stroke("standing-line", "Start at the green dot and go down.", [[50, 15], [50, 85]]),
        ]),
        item("sleeping", "Sleeping line", "—", "Trace the sleeping line.", [
          stroke("sleeping-line", "Start at the green dot and go across.", [[15, 50], [85, 50]]),
        ]),
        item("circle", "Circle", "○", "Trace the circle.", [
          stroke("circle-line", "Go all the way around.", [[50, 20], [78, 35], [78, 65], [50, 80], [22, 65], [22, 35], [50, 20]]),
        ]),
      ],
    },
    mathematics: {
      "Numbers 1–20": [
        item("one", "Number 1", "1", "Trace the number one.", [
          stroke("one-down", "Go down from the top.", [[35, 30], [50, 18], [50, 85]]),
          stroke("one-base", "Draw the bottom line.", [[32, 85], [68, 85]]),
        ]),
        item("two", "Number 2", "2", "Trace the number two.", [
          stroke("two-curve", "Curve over and down.", [[25, 32], [38, 20], [62, 20], [75, 33], [70, 48], [25, 85]]),
          stroke("two-base", "Draw the bottom line.", [[25, 85], [75, 85]]),
        ]),
        item("three", "Number 3", "3", "Trace the number three.", [
          stroke("three-top", "Make the top curve.", [[28, 24], [65, 18], [68, 42], [45, 52]]),
          stroke("three-bottom", "Make the bottom curve.", [[45, 52], [70, 58], [68, 80], [28, 86]]),
        ]),
      ],
      "Number tracing": [
        item("four", "Number 4", "4", "Trace the number four.", [
          stroke("four-down", "Go down, then slide across.", [[60, 15], [60, 85]]),
          stroke("four-cross", "Slide across the middle.", [[20, 65], [82, 65]]),
        ]),
        item("five", "Number 5", "5", "Trace the number five.", [
          stroke("five-top", "Start on the right and go left.", [[75, 20], [30, 20], [27, 50], [60, 48]]),
          stroke("five-bottom", "Curl around the bottom.", [[60, 48], [75, 60], [70, 80], [30, 85]]),
        ]),
      ],
      "Basic 2D shapes": [
        item("shape-circle", "Circle", "○", "Trace the circle.", [
          stroke("shape-circle-line", "Go all the way around.", [[50, 18], [80, 35], [80, 65], [50, 82], [20, 65], [20, 35], [50, 18]]),
        ]),
        item("shape-square", "Square", "□", "Trace the square.", [
          stroke("shape-square-line", "Follow the four sides.", [[22, 22], [78, 22], [78, 78], [22, 78], [22, 22]]),
        ]),
        item("shape-triangle", "Triangle", "△", "Trace the triangle.", [
          stroke("shape-triangle-line", "Follow the three sides.", [[50, 18], [82, 80], [18, 80], [50, 18]]),
        ]),
      ],
    },
  },
  kg2: {
    "language-literacy": {
      "Alphabet mastery": [
        item("capital-m", "Letter M", "M", "Trace the capital letter M.", [
          stroke("m-left", "Go up the left side.", [[20, 85], [20, 15]]),
          stroke("m-middle", "Slide down to the middle.", [[20, 15], [50, 55]]),
          stroke("m-right", "Slide up and down again.", [[50, 55], [80, 15], [80, 85]]),
        ]),
        item("capital-p", "Letter P", "P", "Trace the capital letter P.", [
          stroke("p-stem", "Start at the top and go down.", [[28, 15], [28, 85]]),
          stroke("p-top", "Make the top curve.", [[28, 15], [62, 15], [76, 30], [62, 46], [28, 46]]),
        ]),
      ],
      "Uppercase/lowercase matching": [
        item("small-q", "Small letter q", "q", "Trace the small letter q.", [
          stroke("q-round", "Go around the circle.", [[55, 34], [40, 26], [26, 40], [28, 60], [44, 70], [58, 58], [55, 34]]),
          stroke("q-tail", "Draw the tail down and out.", [[58, 34], [58, 82], [70, 88]]),
        ]),
      ],
      "Guided writing": [
        item("word-sun", "Word sun", "sun", "Trace the word sun.", [
          stroke("sun-s", "Trace the letter s.", [[32, 34], [22, 29], [19, 45], [31, 52], [19, 60], [23, 72], [34, 67]]),
          stroke("sun-u", "Trace the letter u.", [[44, 30], [44, 60], [51, 71], [58, 60], [58, 30]]),
          stroke("sun-n", "Trace the letter n.", [[68, 70], [68, 30], [78, 55], [88, 70], [88, 30]]),
        ]),
      ],
    },
    mathematics: {
      "Number recognition and tracing 1–50": [
        item("number-seven", "Number 7", "7", "Trace the number seven.", [
          stroke("seven-top", "Slide across the top.", [[22, 22], [78, 22]]),
          stroke("seven-down", "Slide down to the bottom.", [[78, 22], [48, 85]]),
        ]),
        item("number-eight", "Number 8", "8", "Trace the number eight.", [
          stroke("eight-top", "Make the top loop.", [[50, 50], [30, 38], [32, 20], [50, 14], [68, 20], [70, 38], [50, 50]]),
          stroke("eight-bottom", "Make the bottom loop.", [[50, 50], [28, 62], [30, 82], [50, 88], [70, 82], [72, 62], [50, 50]]),
        ]),
      ],
    },
    "creative-arts": {
      "Pattern art and guided drawing": [
        item("zigzag", "Zigzag pattern", "⌁", "Trace the zigzag pattern.", [
          stroke("zigzag-line", "Follow the peaks and valleys.", [[15, 75], [30, 30], [45, 75], [60, 30], [75, 75], [88, 30]]),
        ]),
        item("spiral", "Spiral", "◎", "Trace the spiral slowly.", [
          stroke("spiral-line", "Start in the middle and go around.", [[50, 50], [62, 48], [70, 58], [62, 70], [44, 70], [34, 56], [40, 36], [58, 26], [78, 36], [86, 58], [78, 80], [52, 88], [26, 78], [14, 52], [22, 26]]),
        ]),
      ],
    },
  },
};

const SESSION_ITEM_COUNT = 3;

/** Topic indexes that have a ready Trace & Write guide. */
export function traceWriteTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/** Builds a deterministic trace session, or null when the topic has no guide. */
export function buildTraceWriteSession(
  levelId: KgLevelId,
  areaId: string,
  topicIndex: number,
): KgTraceSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = `${levelId}-${areaId}-${topicIndex}`;
  return {
    id: sessionId,
    title: `Trace & Write · ${topic}`,
    items: bank.slice(0, SESSION_ITEM_COUNT).map((traceItem) => ({
      ...traceItem,
      id: `${sessionId}-${traceItem.id}`,
      strokes: traceItem.strokes.map((traceStroke) => ({
        ...traceStroke,
        id: `${sessionId}-${traceItem.id}-${traceStroke.id}`,
      })),
    })),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function distanceToSegment(point: KgTracePoint, start: KgTracePoint, end: KgTracePoint): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return Math.hypot(point.x - start.x, point.y - start.y);
  const ratio = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy), 0, 1);
  const nearestX = start.x + ratio * dx;
  const nearestY = start.y + ratio * dy;
  return Math.hypot(point.x - nearestX, point.y - nearestY);
}

function sampleGuide(points: readonly KgTracePoint[], perSegment = 5): KgTracePoint[] {
  const samples: KgTracePoint[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]!;
    const end = points[index + 1]!;
    for (let step = 0; step <= perSegment; step += 1) {
      const ratio = step / perSegment;
      samples.push({ x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio });
    }
  }
  return samples;
}

export type KgTraceEvaluation = {
  score: number;
  passed: boolean;
  averageDistance: number;
  coverage: number;
};

/**
 * Local, non-recorded feedback. It compares the child's stroke with the guide
 * in the same SVG coordinate space; no correctness value leaves the browser.
 */
export function evaluateTraceStroke(
  guide: readonly KgTracePoint[],
  drawn: readonly KgTracePoint[],
): KgTraceEvaluation {
  if (guide.length < 2 || drawn.length < 2) {
    return { score: 0, passed: false, averageDistance: Number.POSITIVE_INFINITY, coverage: 0 };
  }

  let distanceTotal = 0;
  for (const point of drawn) {
    let nearest = Number.POSITIVE_INFINITY;
    for (let index = 0; index < guide.length - 1; index += 1) {
      nearest = Math.min(nearest, distanceToSegment(point, guide[index]!, guide[index + 1]!));
    }
    distanceTotal += nearest;
  }
  const averageDistance = distanceTotal / drawn.length;

  const samples = sampleGuide(guide);
  const tolerance = 10;
  const covered = samples.filter((sample) =>
    drawn.some((point) => Math.hypot(point.x - sample.x, point.y - sample.y) <= tolerance),
  ).length;
  const coverage = covered / samples.length;
  const score = clamp(
    Math.round((1 - Math.min(averageDistance / 20, 1)) * 100 * coverage),
    0,
    100,
  );

  return {
    score,
    passed: averageDistance <= 10 && coverage >= 0.6,
    averageDistance,
    coverage,
  };
}

/** SVG polyline string helper for the guide and the child's stroke. */
export function toSvgPoints(points: readonly KgTracePoint[]): string {
  return points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}
