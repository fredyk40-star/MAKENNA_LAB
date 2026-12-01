"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { saveNumberProgress } from "@/lib/child-numbers";

const shapes2d = [
  { name: "Circle", kind: "circle", sides: 0, corners: 0 },
  { name: "Square", kind: "square", sides: 4, corners: 4 },
  { name: "Triangle", kind: "triangle", sides: 3, corners: 3 },
  { name: "Rectangle", kind: "rectangle", sides: 4, corners: 4 },
  { name: "Oval", kind: "oval", sides: 0, corners: 0 },
  { name: "Star", kind: "star", sides: 10, corners: 10 },
] as const;

const solids = [
  { name: "Sphere", object: "ball", emoji: "⚽", kind: "sphere" },
  { name: "Cube", object: "dice", emoji: "🎲", kind: "cube" },
  { name: "Cylinder", object: "drum", emoji: "🥁", kind: "cylinder" },
  { name: "Cone", object: "party hat", emoji: "🎉", kind: "cone" },
] as const;

const measurementPairs = [
  {
    comparison: "longer",
    left: { label: "Pencil", emoji: "✏️", value: 15, unit: "cm" },
    right: { label: "Straw", emoji: "🥤", value: 20, unit: "cm" },
  },
  {
    comparison: "taller",
    left: { label: "Small tree", emoji: "🌳", value: 4, unit: "m" },
    right: { label: "Tall tree", emoji: "🌲", value: 7, unit: "m" },
  },
  {
    comparison: "heavier",
    left: { label: "School bag", emoji: "🎒", value: 2, unit: "kg" },
    right: { label: "Rice sack", emoji: "🛍️", value: 5, unit: "kg" },
  },
  {
    comparison: "capacity",
    left: { label: "Cup", emoji: "🥛", value: 200, unit: "ml" },
    right: { label: "Jug", emoji: "🫗", value: 500, unit: "ml" },
  },
] as const;

type Mode = "2d" | "3d" | "measure";
type Shape2DQuestion = {
  kind: "2d";
  shape: (typeof shapes2d)[number];
  prompt: string;
  answer: string;
  choices: string[];
};
type SolidQuestion = {
  kind: "3d";
  solid: (typeof solids)[number];
  prompt: string;
  answer: string;
  choices: string[];
};
type MeasurementQuestion = {
  kind: "measurement";
  prompt: string;
  answer: string;
  choices: string[];
  pair: (typeof measurementPairs)[number];
};
type BlocksQuestion = {
  kind: "blocks";
  prompt: string;
  answer: string;
  choices: string[];
  blocks: number;
};
type Question = Shape2DQuestion | SolidQuestion | MeasurementQuestion | BlocksQuestion;

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function makeQuestion(mode: Mode): Question {
  if (mode === "2d") {
    const shape = shapes2d[randomInt(0, shapes2d.length - 1)]!;
    if (Math.random() < 0.55) {
      return {
        kind: "2d",
        shape,
        prompt: "What is the name of this shape?",
        answer: shape.name,
        choices: shuffle([
          shape.name,
          ...shuffle(shapes2d.filter((item) => item.name !== shape.name))
            .slice(0, 3)
            .map((item) => item.name),
        ]),
      };
    }
    const asksSides = Math.random() < 0.5;
    const answer = String(asksSides ? shape.sides : shape.corners);
    const choices = shuffle([...new Set([0, 3, 4, 5, 10].map(String))]);
    return {
      kind: "2d",
      shape,
      prompt: `How many ${asksSides ? "straight sides" : "corners"} does this shape have?`,
      answer,
      choices: shuffle([answer, ...choices.filter((choice) => choice !== answer).slice(0, 3)]),
    };
  }

  if (mode === "3d") {
    const solid = solids[randomInt(0, solids.length - 1)]!;
    return {
      kind: "3d",
      solid,
      prompt: `A ${solid.object} is shaped like which 3D object?`,
      answer: solid.name,
      choices: shuffle([
        solid.name,
        ...shuffle(solids.filter((item) => item.name !== solid.name))
          .slice(0, 3)
          .map((item) => item.name),
      ]),
    };
  }

  if (Math.random() < 0.3) {
    const blocks = randomInt(3, 8);
    return {
      kind: "blocks",
      prompt: "How many blocks long is the pencil?",
      answer: String(blocks),
      choices: shuffle([...new Set([blocks, blocks - 1, blocks + 1, blocks + 2])].map(String)),
      blocks,
    };
  }

  const pair = measurementPairs[randomInt(0, measurementPairs.length - 1)]!;
  const chooseLarger = Math.random() < 0.5;
  const adjective = pair.comparison === "capacity"
    ? chooseLarger ? "holds more water" : "holds less water"
    : pair.comparison === "longer"
      ? chooseLarger ? "longer" : "shorter"
      : pair.comparison === "taller"
        ? chooseLarger ? "taller" : "shorter"
        : chooseLarger ? "heavier" : "lighter";
  const answer = (chooseLarger ? pair.left.value > pair.right.value : pair.left.value < pair.right.value)
    ? pair.left.label
    : pair.right.label;
  return {
    kind: "measurement",
    pair,
    prompt: `Which item is ${adjective}?`,
    answer,
    choices: shuffle([pair.left.label, pair.right.label]),
  };
}

function ShapeDrawing({ kind, label }: { kind: string; label: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={label} className="h-32 w-32">
      {kind === "circle" ? <circle cx="60" cy="60" r="42" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="5" /> : null}
      {kind === "square" ? <rect x="22" y="22" width="76" height="76" rx="3" fill="#a78bfa" stroke="#6d28d9" strokeWidth="5" /> : null}
      {kind === "triangle" ? <polygon points="60,15 105,98 15,98" fill="#fbbf24" stroke="#b45309" strokeWidth="5" strokeLinejoin="round" /> : null}
      {kind === "rectangle" ? <rect x="14" y="32" width="92" height="56" rx="3" fill="#34d399" stroke="#047857" strokeWidth="5" /> : null}
      {kind === "oval" ? <ellipse cx="60" cy="60" rx="48" ry="31" fill="#fb7185" stroke="#be123c" strokeWidth="5" /> : null}
      {kind === "star" ? <polygon points="60,10 72,44 108,44 79,65 90,101 60,80 30,101 41,65 12,44 48,44" fill="#facc15" stroke="#a16207" strokeWidth="5" strokeLinejoin="round" /> : null}
    </svg>
  );
}

function SolidDrawing({ kind, label }: { kind: string; label: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={label} className="h-32 w-32">
      {kind === "sphere" ? <><circle cx="60" cy="60" r="43" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" /><path d="M25 42c23 13 47 23 70 27M42 20c-4 28 8 56 34 79M78 20c4 28-8 56-34 79" fill="none" stroke="#dbeafe" strokeWidth="3" /></> : null}
      {kind === "cube" ? <><path d="M60 14 103 38 60 62 17 38 60 14Z" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="4" /><path d="M17 38v48l43 24V62L17 38Z" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" /><path d="M103 38v48l-43 24V62l43-24Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="4" /></> : null}
      {kind === "cylinder" ? <><path d="M22 30v60c0 12 76 12 76 0V30" fill="#a78bfa" stroke="#6d28d9" strokeWidth="4" /><ellipse cx="60" cy="30" rx="38" ry="13" fill="#ddd6fe" stroke="#6d28d9" strokeWidth="4" /><path d="M22 90c0 12 76 12 76 0" fill="none" stroke="#6d28d9" strokeWidth="4" /></> : null}
      {kind === "cone" ? <><path d="M60 14 18 92c-7 14 91 14 84 0L60 14Z" fill="#fb923c" stroke="#c2410c" strokeWidth="4" /><ellipse cx="60" cy="92" rx="42" ry="12" fill="#fed7aa" stroke="#c2410c" strokeWidth="4" /></> : null}
    </svg>
  );
}

function MeasurementVisual({ pair }: { pair: MeasurementQuestion["pair"] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Compare the measurements">
      {[pair.left, pair.right].map((item) => (
        <div key={item.label} className="rounded-2xl border border-card-border bg-background p-4">
          <p className="text-center text-3xl" aria-hidden="true">{item.emoji}</p>
          <p className="mt-1 text-center font-bold text-foreground">{item.label}</p>
          <div className="mt-3 h-5 rounded-full bg-foreground/10">
            <div
              className="h-5 rounded-full bg-sky-500"
              style={{ width: `${Math.min(100, 25 + (item.value / pair.right.value) * 55)}%` }}
            />
          </div>
          <p className="mt-2 text-center text-sm font-semibold text-foreground/75">{item.value} {item.unit}</p>
        </div>
      ))}
    </div>
  );
}

export default function ShapesMeasurement() {
  const [mode, setMode] = useState<Mode>("2d");
  const [question, setQuestion] = useState<Question>(() => makeQuestion("2d"));
  const [selected, setSelected] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);

  function startChallenge(nextMode: Mode = mode) {
    setMode(nextMode);
    setQuestion(makeQuestion(nextMode));
    setSelected(null);
    setMistakes(0);
    setComplete(false);
    setFeedback("");
    setSaveMessage("");
    saveStarted.current = false;
  }

  async function saveProgress() {
    if (saveStarted.current) return;
    saveStarted.current = true;
    try {
      await saveNumberProgress("shapes-measurement", Math.max(0, 100 - mistakes * 10));
      setSaveMessage("Your shapes and measurement practice has been saved.");
    } catch {
      setSaveMessage("Great answer. Progress could not be saved right now.");
    }
  }

  function chooseAnswer(answer: string) {
    if (complete) return;
    setSelected(answer);
    if (answer !== question.answer) {
      setMistakes((current) => current + 1);
      setFeedback("Not quite. Look carefully and try another answer.");
      speakText("Not quite. Look carefully and try again.");
      return;
    }
    const message = `Correct! ${question.answer}.`;
    setComplete(true);
    setFeedback(message);
    speakText(message);
    void saveProgress();
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-700 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">Shapes & Measurement</h1>
        <p className="mt-2 text-white/90">Explore shapes, compare everyday things, and measure with blocks.</p>
        <SpeakButton text="Explore shapes and measurement. Look at shapes, compare everyday things, and measure with blocks." label="Hear instructions" className="border border-white/30 bg-white/15 text-white" />
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Choose a shapes and measurement activity">
        {([
          ["2d", "2D Shapes"],
          ["3d", "3D Shapes"],
          ["measure", "Measurement"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => startChallenge(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${mode === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-center text-xl font-bold text-foreground">{question.prompt}</h2>
        <div className="mx-auto mt-5 flex min-h-44 max-w-2xl flex-col items-center justify-center gap-3 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/20">
          {question.kind === "2d" ? (
            <>
              <ShapeDrawing kind={question.shape.kind} label={`${question.shape.name} shape`} />
              <SpeakButton text={question.shape.name} label={`Hear ${question.shape.name}`} />
            </>
          ) : null}
          {question.kind === "3d" ? (
            <>
              <span className="text-6xl" role="img" aria-label={question.solid.object}>{question.solid.emoji}</span>
              <p className="text-sm font-semibold text-foreground/70">Everyday object: {question.solid.object}</p>
              {complete ? (
                <>
                  <SolidDrawing kind={question.solid.kind} label={`${question.solid.name} 3D shape`} />
                  <SpeakButton text={question.solid.name} label={`Hear ${question.solid.name}`} />
                </>
              ) : null}
            </>
          ) : null}
          {question.kind === "measurement" ? <MeasurementVisual pair={question.pair} /> : null}
          {question.kind === "blocks" ? (
            <div className="w-full max-w-xl rounded-2xl border border-card-border bg-background p-4 text-center">
              <p className="text-4xl" aria-hidden="true">✏️</p>
              <p className="font-bold text-foreground">Pencil</p>
              <div className="mt-3 flex justify-center overflow-x-auto" role="img" aria-label={`Pencil is ${question.blocks} blocks long`}>
                {Array.from({ length: question.blocks }, (_, index) => (
                  <span key={index} className="flex h-10 w-10 shrink-0 items-center justify-center border border-amber-700 bg-amber-200 text-sm font-bold text-amber-950">{index + 1}</span>
                ))}
              </div>
              <div className="mt-1 flex justify-center text-xs text-foreground/60">
                {Array.from({ length: question.blocks + 1 }, (_, index) => <span key={index} className="w-10 shrink-0">{index}</span>)}
              </div>
              <p className="mt-2 text-sm text-foreground/70">Each block is one unit long.</p>
            </div>
          ) : null}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {question.choices.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={selected === choice}
              disabled={complete}
              onClick={() => chooseAnswer(choice)}
              className={`min-h-14 rounded-xl border-2 px-3 py-2 font-bold transition disabled:cursor-default ${selected === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"}`}
            >
              {choice}
            </button>
          ))}
        </div>
        {feedback ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{feedback}</p> : null}
        {saveMessage ? <p role="status" className="mt-2 text-center text-sm text-foreground/70">{saveMessage}</p> : null}
        {complete ? (
          <button type="button" onClick={() => startChallenge()} className="mt-4 min-h-12 w-full rounded-xl bg-primary px-4 py-3 font-bold text-white hover:opacity-90">
            Try another {mode === "measure" ? "measurement" : "shape"} challenge
          </button>
        ) : null}
      </section>

      <Link href="/child/123-numbers" className="self-center rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5">
        Back to 123 Numbers World
      </Link>
    </main>
  );
}
