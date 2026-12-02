"use client";

import { useSyncExternalStore, useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { saveNumberProgress } from "@/lib/child-numbers";

type ShapeKind = "circle" | "square" | "triangle" | "rectangle" | "oval" | "star";
type SolidKind = "sphere" | "cube" | "cylinder" | "cone";

type LevelQuestion = {
  prompt: string;
  answer: string;
  choices: string[];
  explanation: string;
  visual:
    | { kind: "shape"; shape: ShapeKind }
    | { kind: "solid"; solid: SolidKind }
    | { kind: "compare"; left: { label: string; emoji: string; value: number; unit: string }; right: { label: string; emoji: string; value: number; unit: string } }
    | { kind: "pencil"; units: number }
    | { kind: "ruler"; start: number; length: number };
};

const SHAPES: { name: string; kind: ShapeKind; sides: number; corners: number }[] = [
  { name: "Circle", kind: "circle", sides: 0, corners: 0 },
  { name: "Square", kind: "square", sides: 4, corners: 4 },
  { name: "Triangle", kind: "triangle", sides: 3, corners: 3 },
  { name: "Rectangle", kind: "rectangle", sides: 4, corners: 4 },
  { name: "Oval", kind: "oval", sides: 0, corners: 0 },
  { name: "Star", kind: "star", sides: 10, corners: 10 },
];

const SOLIDS: { name: SolidKind; emoji: string; objects: string[]; faces: number; edges: number; corners: number }[] = [
  { name: "sphere", emoji: "⚽", objects: ["ball", "orange", "calabash"], faces: 1, edges: 0, corners: 0 },
  { name: "cube", emoji: "🎲", objects: ["dice", "sugar cube"], faces: 6, edges: 12, corners: 8 },
  { name: "cylinder", emoji: "🥁", objects: ["drum", "milk tin"], faces: 3, edges: 2, corners: 0 },
  { name: "cone", emoji: "🎉", objects: ["party hat", "ice cream cone"], faces: 2, edges: 1, corners: 1 },
];

const SOLID_NAMES = ["Sphere", "Cube", "Cylinder", "Cone"];

const LEVELS = [
  { id: 1, title: "2D shape names", focus: "Name circles, squares, triangles, rectangles, ovals and stars", emoji: "🔺" },
  { id: 2, title: "2D shape properties", focus: "Count straight sides and corners", emoji: "📐" },
  { id: 3, title: "Meet 3D shapes", focus: "Match everyday objects to solids", emoji: "🧊" },
  { id: 4, title: "3D shape properties", focus: "Faces, edges and corners of solids", emoji: "🎲" },
  { id: 5, title: "Compare measurements", focus: "Longer, shorter, taller, heavier, holds more", emoji: "⚖️" },
  { id: 6, title: "Measure with units", focus: "Read a ruler and measure with non-standard units", emoji: "📏" },
];

const STORAGE_KEY = "makenna:shapes-mastery:v1";
const EMPTY_STARS: Record<string, number> = {};
const starListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedStars: Record<string, number> = EMPTY_STARS;

function parseStars(raw: string | null): Record<string, number> {
  if (!raw) return EMPTY_STARS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY_STARS;
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && value >= 1 && value <= 3) result[key] = value;
    }
    return result;
  } catch {
    return EMPTY_STARS;
  }
}

function getStarsSnapshot() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedStars = parseStars(raw);
    }
  } catch {
    return cachedStars;
  }
  return cachedStars;
}

function getServerStarsSnapshot() {
  return EMPTY_STARS;
}

function subscribeStars(listener: () => void) {
  starListeners.add(listener);
  return () => {
    starListeners.delete(listener);
  };
}

function persistStars(stars: Record<string, number>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stars));
  } catch {
    /* The activity still works without storage. */
  }
  for (const listener of starListeners) listener();
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

function sample<T>(values: readonly T[], count: number): T[] {
  return shuffle(values).slice(0, count);
}

function withDistractors(answer: string, pool: readonly string[]): string[] {
  return shuffle([answer, ...sample(pool.filter((value) => value !== answer), 3)]);
}

function numberChoices(answer: string, pool: readonly string[]): string[] {
  return shuffle([answer, ...sample(pool.filter((value) => value !== answer), 3)]);
}

const COMPARISONS = [
  { adjective: "longer", left: { label: "Pencil", emoji: "✏️", value: 15, unit: "cm" }, right: { label: "Straw", emoji: "🥤", value: 20, unit: "cm" } },
  { adjective: "taller", left: { label: "Small tree", emoji: "🌳", value: 4, unit: "m" }, right: { label: "Tall tree", emoji: "🌲", value: 7, unit: "m" } },
  { adjective: "heavier", left: { label: "School bag", emoji: "🎒", value: 2, unit: "kg" }, right: { label: "Rice sack", emoji: "🛍️", value: 5, unit: "kg" } },
  { adjective: "holds more water", left: { label: "Cup", emoji: "🥛", value: 200, unit: "ml" }, right: { label: "Jug", emoji: "🫗", value: 500, unit: "ml" } },
];

function buildQuestions(levelId: number): LevelQuestion[] {
  if (levelId === 1) {
    return sample(SHAPES, 4).map((shape) => ({
      prompt: "What is the name of this shape?",
      answer: shape.name,
      choices: withDistractors(shape.name, SHAPES.map((item) => item.name)),
      explanation: `This is a ${shape.name.toLowerCase()}.`,
      visual: { kind: "shape", shape: shape.kind },
    }));
  }

  if (levelId === 2) {
    return sample(SHAPES.filter((shape) => shape.name !== "Star"), 4).map((shape) => {
      const asksSides = Math.random() < 0.5;
      const answer = String(asksSides ? shape.sides : shape.corners);
      return {
        prompt: `How many ${asksSides ? "straight sides" : "corners"} does this shape have?`,
        answer,
        choices: numberChoices(answer, ["0", "3", "4", "5", "10"]),
        explanation: `A ${shape.name.toLowerCase()} has ${shape.sides} straight sides and ${shape.corners} corners.`,
        visual: { kind: "shape", shape: shape.kind },
      };
    });
  }

  if (levelId === 3) {
    return sample(
      SOLIDS.flatMap((solid) => solid.objects.map((object) => ({ solid, object }))),
      4,
    ).map(({ solid, object }) => ({
      prompt: `A ${object} is shaped like which 3D object?`,
      answer: solid.name[0]!.toUpperCase() + solid.name.slice(1),
      choices: shuffle(SOLID_NAMES),
      explanation: `A ${object} is like a ${solid.name}.`,
      visual: { kind: "solid", solid: solid.name },
    }));
  }

  if (levelId === 4) {
    return sample(SOLIDS, 4).map((solid) => {
      const asks = sample(["faces", "edges", "corners"], 1)[0]!;
      const value = asks === "faces" ? solid.faces : asks === "edges" ? solid.edges : solid.corners;
      return {
        prompt: `How many ${asks} does a ${solid.name} have?`,
        answer: String(value),
        choices: numberChoices(String(value), ["0", "1", "2", "6", "8", "12"]),
        explanation: `A ${solid.name} has ${solid.faces} faces, ${solid.edges} edges and ${solid.corners} corners.`,
        visual: { kind: "solid", solid: solid.name },
      };
    });
  }

  if (levelId === 5) {
    return sample(COMPARISONS, 3).map((pair) => {
      const chooseLarger = Math.random() < 0.5;
      const answerIsLeft = chooseLarger ? pair.left.value > pair.right.value : pair.left.value < pair.right.value;
      return {
        prompt: `Which item is ${pair.adjective}?`,
        answer: answerIsLeft ? pair.left.label : pair.right.label,
        choices: shuffle([pair.left.label, pair.right.label]),
        explanation: `${pair.left.label} is ${pair.left.value} ${pair.left.unit} and ${pair.right.label} is ${pair.right.value} ${pair.right.unit}.`,
        visual: { kind: "compare", left: pair.left, right: pair.right },
      };
    });
  }

  const rulerQuestions: LevelQuestion[] = Array.from({ length: 2 }, () => {
    const length = randomInt(3, 8);
    return {
      prompt: "How long is the crayon in centimetres?",
      answer: String(length),
      choices: numberChoices(String(length), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]),
      explanation: `Count the spaces from 0 to ${length}. The crayon is ${length} cm long.`,
      visual: { kind: "ruler", start: 0, length },
    };
  });
  const pencilQuestions: LevelQuestion[] = Array.from({ length: 2 }, () => {
    const units = randomInt(4, 9);
    return {
      prompt: "How many paperclips long is the pencil?",
      answer: String(units),
      choices: numberChoices(String(units), ["3", "4", "5", "6", "7", "8", "9", "10"]),
      explanation: `The pencil is ${units} paperclips long.`,
      visual: { kind: "pencil", units },
    };
  });

  return [...rulerQuestions, ...pencilQuestions];
}

function ShapeArt({ kind }: { kind: ShapeKind }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-32 w-32">
      {kind === "circle" ? <circle cx="60" cy="60" r="42" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="5" /> : null}
      {kind === "square" ? <rect x="22" y="22" width="76" height="76" rx="3" fill="#34d399" stroke="#047857" strokeWidth="5" /> : null}
      {kind === "triangle" ? <polygon points="60,15 105,98 15,98" fill="#fbbf24" stroke="#b45309" strokeWidth="5" strokeLinejoin="round" /> : null}
      {kind === "rectangle" ? <rect x="14" y="32" width="92" height="56" rx="3" fill="#34d399" stroke="#047857" strokeWidth="5" /> : null}
      {kind === "oval" ? <ellipse cx="60" cy="60" rx="48" ry="31" fill="#fb7185" stroke="#be123c" strokeWidth="5" /> : null}
      {kind === "star" ? <polygon points="60,10 72,44 108,44 79,65 90,101 60,80 30,101 41,65 12,44 48,44" fill="#facc15" stroke="#a16207" strokeWidth="5" strokeLinejoin="round" /> : null}
    </svg>
  );
}

function SolidArt({ kind }: { kind: SolidKind }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-32 w-32">
      {kind === "sphere" ? (
        <>
          <circle cx="60" cy="60" r="43" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M25 42c23 13 47 23 70 27M42 20c-4 28 8 56 34 79M78 20c4 28-8 56-34 79" fill="none" stroke="#dbeafe" strokeWidth="3" />
        </>
      ) : null}
      {kind === "cube" ? (
        <>
          <path d="M60 14 103 38 60 62 17 38 60 14Z" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M17 38v48l43 24V62L17 38Z" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M103 38v48l-43 24V62l43-24Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="4" />
        </>
      ) : null}
      {kind === "cylinder" ? (
        <>
          <path d="M22 30v60c0 12 76 12 76 0V30" fill="#34d399" stroke="#047857" strokeWidth="4" />
          <ellipse cx="60" cy="30" rx="38" ry="13" fill="#ddd6fe" stroke="#047857" strokeWidth="4" />
          <path d="M22 90c0 12 76 12 76 0" fill="none" stroke="#047857" strokeWidth="4" />
        </>
      ) : null}
      {kind === "cone" ? (
        <>
          <path d="M60 14 18 92c-7 14 91 14 84 0L60 14Z" fill="#fb923c" stroke="#c2410c" strokeWidth="4" />
          <ellipse cx="60" cy="92" rx="42" ry="12" fill="#fed7aa" stroke="#c2410c" strokeWidth="4" />
        </>
      ) : null}
    </svg>
  );
}

function LevelVisual({ visual }: { visual: LevelQuestion["visual"] }) {
  if (visual.kind === "shape") return <ShapeArt kind={visual.shape} />;
  if (visual.kind === "solid") return <SolidArt kind={visual.solid} />;

  if (visual.kind === "compare") {
    const max = Math.max(visual.left.value, visual.right.value);
    return (
      <div className="grid w-full gap-3 sm:grid-cols-2">
        {[visual.left, visual.right].map((item) => (
          <div key={item.label} className="rounded-2xl border border-card-border bg-background p-3">
            <p className="text-center text-3xl" aria-hidden="true">{item.emoji}</p>
            <p className="mt-1 text-center font-bold text-foreground">{item.label}</p>
            <div className="mt-2 h-4 rounded-full bg-foreground/10">
              <div className="h-4 rounded-full bg-sky-500" style={{ width: `${(item.value / max) * 100}%` }} />
            </div>
            <p className="mt-1 text-center text-sm font-semibold text-foreground/70">{item.value} {item.unit}</p>
          </div>
        ))}
      </div>
    );
  }

  if (visual.kind === "pencil") {
    return (
      <div className="w-full rounded-2xl border border-card-border bg-background p-4">
        <div className="flex items-center gap-1 overflow-x-auto" role="img" aria-label={`A pencil ${visual.units} units long`}>
          <span aria-hidden="true" className="text-3xl">✏️</span>
          <div className="flex">
            {Array.from({ length: visual.units }, (_, index) => (
              <span key={index} className="h-8 w-8 shrink-0 border-2 border-amber-700 bg-amber-200" />
            ))}
          </div>
        </div>
        <p className="mt-2 text-sm text-foreground/70">Each small part is one paperclip long.</p>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 300 100" className="w-full max-w-lg" role="img" aria-label="A crayon on a centimetre ruler">
      <rect x="10" y="48" width="280" height="30" fill="#fef3c7" stroke="#92400e" strokeWidth="2" rx="3" />
      {Array.from({ length: 11 }, (_, index) => (
        <g key={index}>
          <line x1={10 + index * 26} y1="48" x2={10 + index * 26} y2="68" stroke="#92400e" strokeWidth="2" />
          <text x={10 + index * 26} y="90" fontSize="11" textAnchor="middle" fill="#92400e">{index}</text>
        </g>
      ))}
      <rect x={10 + visual.start * 26} y="20" width={visual.length * 26} height="20" rx="3" fill="#f87171" stroke="#991b1b" strokeWidth="2" />
      <polygon points={`${10 + (visual.start + visual.length) * 26},20 ${10 + (visual.start + visual.length) * 26 + 12},30 ${10 + (visual.start + visual.length) * 26},40`} fill="#fca5a5" stroke="#991b1b" strokeWidth="2" />
    </svg>
  );
}

export function ShapeLearningPath() {
  const toast = useToast();
  const stars = useSyncExternalStore(subscribeStars, getStarsSnapshot, getServerStarsSnapshot);
  const [activeLevel, setActiveLevel] = useState<number | null>(null);
  const [questions, setQuestions] = useState<LevelQuestion[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [levelDone, setLevelDone] = useState(false);

  const level = LEVELS.find((item) => item.id === activeLevel) ?? null;
  const question = questions[questionIndex];

  function isUnlocked(levelId: number) {
    return levelId === 1 || (stars[String(levelId - 1)] ?? 0) > 0;
  }

  function startLevel(levelId: number) {
    if (!isUnlocked(levelId)) return;
    setActiveLevel(levelId);
    setQuestions(buildQuestions(levelId));
    setQuestionIndex(0);
    setMistakes(0);
    setPicked(null);
    setFeedback("");
    setLevelDone(false);
    const info = LEVELS.find((item) => item.id === levelId)!;
    speakText(`${info.title}. ${info.focus}.`);
  }

  function answer(choice: string) {
    if (!question || picked !== null || levelDone) return;
    setPicked(choice);
    if (choice !== question.answer) {
      setMistakes((current) => current + 1);
      setFeedback(`Not quite. ${question.explanation} Try another answer.`);
      speakText("Not quite. Try another answer.");
      setPicked(null);
      return;
    }
    setFeedback(`Correct! ${question.explanation}`);
    speakText(`Correct! ${question.explanation}`);
    if (questionIndex + 1 < questions.length) return;
    finishLevel();
  }

  function finishLevel() {
    if (!level) return;
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
    const key = String(level.id);
    const nextStars = { ...stars, [key]: Math.max(stars[key] ?? 0, earned) };
    setLevelDone(true);
    persistStars(nextStars);
    toast.celebrate(`${level.title} complete! ${"⭐".repeat(earned)}`);
    void saveNumberProgress("shapes-measurement", Math.max(40, 100 - mistakes * 15)).catch(() => {});
  }

  function nextQuestion() {
    setQuestionIndex((current) => current + 1);
    setPicked(null);
    setFeedback("");
  }

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Learning path</h2>
          <p className="mt-1 text-sm text-foreground/70">Six levels from 2D shapes to measuring. Earn a star for each level you finish.</p>
        </div>
        <SpeakButton
          text="This is your shapes learning path. Finish a level to unlock the next one. You can earn up to three stars."
          label="Hear how it works"
        />
      </div>

      <StaggeredGrid columns={3} gap="sm" className="mt-4">
        {LEVELS.map((item) => {
          const unlocked = isUnlocked(item.id);
          const earned = stars[String(item.id)] ?? 0;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={activeLevel === item.id}
              disabled={!unlocked}
              onClick={() => startLevel(item.id)}
              className={`flex min-h-24 flex-col items-start rounded-2xl border-2 p-3 text-left transition ${
                activeLevel === item.id
                  ? "border-primary bg-primary/10"
                  : unlocked
                    ? "border-card-border bg-background hover:bg-foreground/5"
                    : "border-card-border bg-background opacity-55"
              }`}
            >
              <span className="text-2xl" aria-hidden="true">{unlocked ? item.emoji : "🔒"}</span>
              <span className="mt-1 text-sm font-bold text-foreground">Level {item.id}: {item.title}</span>
              <span className="mt-0.5 text-xs text-foreground/60">{item.focus}</span>
              <span className="mt-1 text-sm" aria-label={`${earned} of 3 stars`}>
                {earned > 0 ? "⭐".repeat(earned) + "☆".repeat(3 - earned) : unlocked ? "☆☆☆" : "Locked"}
              </span>
            </button>
          );
        })}
      </StaggeredGrid>

      {level && question ? (
        <div className="mt-5 rounded-2xl border border-card-border bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-primary">Level {level.id} · Question {questionIndex + 1} of {questions.length}</p>
              <h3 className="mt-1 text-lg font-bold text-foreground">{question.prompt}</h3>
            </div>
            <SpeakButton text={question.prompt} label="Hear the question" />
          </div>

          <div className="mt-4 flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/20">
            <LevelVisual visual={question.visual} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {question.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={picked === choice}
                disabled={levelDone}
                onClick={() => answer(choice)}
                className={`min-h-14 rounded-xl border-2 px-2 py-2 font-bold transition disabled:cursor-default ${
                  picked === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
                }`}
              >
                {choice}
              </button>
            ))}
          </div>

          {feedback ? (
            <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
              {feedback}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {!levelDone && picked === question.answer && questionIndex + 1 < questions.length ? (
              <button type="button" onClick={nextQuestion} className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90">
                Next question →
              </button>
            ) : null}
            {levelDone ? (
              <>
                <p className="w-full text-center text-lg font-extrabold text-amber-500">
                  {"⭐".repeat(stars[String(level.id)] ?? 1)}
                </p>
                <button
                  type="button"
                  onClick={() => startLevel(level.id)}
                  className="min-h-11 rounded-xl border border-card-border bg-card px-5 font-bold text-foreground hover:bg-foreground/5"
                >
                  Play this level again
                </button>
                {LEVELS.some((item) => item.id === level.id + 1) ? (
                  <button type="button" onClick={() => startLevel(level.id + 1)} className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90">
                    Next level →
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="mt-5 rounded-2xl border border-dashed border-card-border bg-background p-4 text-center text-sm font-semibold text-foreground/70">
          Choose Level 1 to begin. Finish a level to unlock the next one.
        </p>
      )}

      <p className="mt-4 text-center text-sm text-foreground/60">
        Stars earned: {Object.values(stars).reduce((total, value) => total + value, 0)} of {LEVELS.length * 3}
      </p>
    </section>
  );
}
