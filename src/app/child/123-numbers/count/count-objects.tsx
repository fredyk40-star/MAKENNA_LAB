"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ActivitySessionPrompt, ActivitySessionStatus } from "@/components/child/ActivitySessionPrompt";
import { speakText } from "@/components/child/SpeakButton";
import { useChildActivitySession } from "@/hooks/use-child-activity-session";
import { useAutoSpeak } from "@/hooks/use-auto-speak";
import { useGestures } from "@/hooks/use-gestures";
import { childActivitySessionSchemas, type ChildActivitySessionState } from "@/lib/child-activity-sessions";
import { saveNumberProgress } from "@/lib/child-numbers";

const objects = [
  { name: "apples", image: "/images/apple.png" },
  { name: "mangoes", image: "/images/mango.png" },
  { name: "bananas", image: "/images/banana.png" },
  { name: "oranges", image: "/images/orange.png" },
  { name: "balls", image: "/images/ball.png" },
  { name: "pencils", image: "/images/pencil.png" },
  { name: "stars", image: "/images/star.png" },
  { name: "fish", image: "/images/fish.png" },
  { name: "cars", image: "/images/car.png" },
  { name: "trees", image: "/images/tree.png" },
];

type Mode = "group" | "missing" | "compare";
type Question =
  | { kind: "group"; item: (typeof objects)[number]; amount: number }
  | { kind: "missing"; item: (typeof objects)[number]; target: number; amount: number }
  | { kind: "compare"; item: (typeof objects)[number]; left: number; right: number };

function restoreQuestion(
  saved: ChildActivitySessionState<"count-objects">["question"],
): Question | null {
  const item = objects.find(
    (candidate) => candidate.name === saved.item.name && candidate.image === saved.item.image,
  );
  if (!item) return null;

  if (saved.kind === "group") return { kind: saved.kind, item, amount: saved.amount };
  if (saved.kind === "missing") {
    return { kind: saved.kind, item, target: saved.target, amount: saved.amount };
  }
  return { kind: saved.kind, item, left: saved.left, right: saved.right };
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createQuestion(mode: Mode): Question {
  const item = objects[randomInt(0, objects.length - 1)]!;
  if (mode === "group") return { kind: mode, item, amount: randomInt(3, 8) };
  if (mode === "missing") {
    const target = randomInt(5, 10);
    return { kind: mode, item, target, amount: randomInt(1, target - 1) };
  }
  const left = randomInt(2, 8);
  const right = left === 8 ? left - 1 : left + randomInt(1, 3);
  return { kind: mode, item, left, right };
}

function objectOptions(answer: number) {
  const choices = new Set([answer, Math.max(1, answer - 1), answer + 1, answer + 2]);
  let next = answer + 3;
  while (choices.size < 4) choices.add(next++);
  return [...choices].slice(0, 4);
}

function Picture({ item, index, badge, onClick }: {
  item: (typeof objects)[number];
  index: number;
  badge?: number;
  onClick?: () => void;
}) {
  const image = (
    <>
      <Image src={item.image} alt="" width={52} height={52} className="h-11 w-11 object-contain sm:h-13 sm:w-13" />
      {badge !== undefined ? (
        <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">
          {badge}
        </span>
      ) : null}
    </>
  );

  if (!onClick) {
    return <span key={index} className="relative inline-flex h-14 w-14 items-center justify-center">{image}</span>;
  }
  return (
    <button
      key={index}
      type="button"
      onClick={onClick}
      aria-label={`${item.name}, object ${index + 1}${badge === undefined ? ", tap to count" : `, counted ${badge}`}`}
      aria-pressed={badge !== undefined}
      className={`relative inline-flex h-14 w-14 items-center justify-center rounded-xl border-2 transition ${
        badge === undefined ? "border-card-border bg-background hover:border-primary" : "border-emerald-500 bg-emerald-50"
      }`}
    >
      {image}
    </button>
  );
}

export default function CountObjects() {
  const activityRef = useRef<HTMLElement>(null);
  const session = useChildActivitySession(
    "count-objects",
    childActivitySessionSchemas["count-objects"],
  );
  const { canSave, save } = session;
  const [mode, setMode] = useState<Mode>("group");
  const [question, setQuestion] = useState<Question>(() => ({
    kind: "group",
    item: objects[1]!,
    amount: 5,
  }));
  const [tapped, setTapped] = useState<number[]>([]);
  const [choice, setChoice] = useState<number | "left" | "right" | null>(null);
  const [feedback, setFeedback] = useState("");
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    if (!hasStarted || !canSave) return;
    const timer = window.setTimeout(() => {
      void save({ mode, question, tapped, choice, feedback });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [canSave, choice, feedback, hasStarted, mode, question, save, tapped]);

  function startRound(nextMode = mode) {
    session.allowSaving();
    setHasStarted(true);
    setMode(nextMode);
    setQuestion(createQuestion(nextMode));
    setTapped([]);
    setChoice(null);
    setFeedback("");
  }

  function questionAnswer() {
    if (question.kind === "group") return question.amount;
    if (question.kind === "missing") return question.target - question.amount;
    return question.left > question.right ? "left" : "right";
  }

  async function answerQuestion(selected: number | "left" | "right") {
    setHasStarted(true);
    setChoice(selected);
    const correct = selected === questionAnswer();
    const message = correct ? "Correct! Great counting!" : "Not quite. Have another look and try again.";
    setFeedback(message);
    speakText(message);
    if (correct) {
      void session.complete();
      try {
        await saveNumberProgress("count-objects", 100);
      } catch {
        setFeedback(`${message} Your progress could not be saved right now.`);
      }
    }
  }

  function tapObject(index: number) {
    if (tapped.includes(index)) return;
    setHasStarted(true);
    const nextCount = tapped.length + 1;
    setTapped((current) => [...current, index]);
    speakText(String(nextCount));
  }

  const prompt = question.kind === "group"
    ? `How many ${question.item.name} can you see? Tap each one to count.`
    : question.kind === "missing"
      ? `We need ${question.target} ${question.item.name}, but only ${question.amount} are in the basket. How many are missing?`
      : `Which group has more ${question.item.name}?`;

  useAutoSpeak(prompt, { delay: 500, once: false });
  useGestures(activityRef, {
    onSwipeLeft: () => startRound(),
    onLongPress: () => speakText(prompt),
  });

  return (
    <>
    <ActivitySessionPrompt
      title="Count Objects"
      loading={session.loading}
      hasSavedSession={session.hasSavedSession}
      busy={session.busy}
      message={session.message}
      onContinue={() => session.continueSession((saved) => {
        const restoredQuestion = restoreQuestion(saved.question);
        if (!restoredQuestion) {
          setFeedback("This saved question is no longer available. Start a new question.");
          return;
        }
        setMode(saved.mode);
        setQuestion(restoredQuestion);
        setTapped(saved.tapped);
        setChoice(saved.choice);
        setFeedback(saved.feedback);
        setHasStarted(true);
      })}
      onStartFresh={() => {
        setHasStarted(false);
        void session.startFresh();
      }}
    />
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <ActivitySessionStatus message={session.message} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Numbers & Counting</p>
          <h1 className="text-3xl font-extrabold text-foreground">Count Objects</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Counting activity modes">
        {([
          ["group", "Count the group"],
          ["missing", "Find what is missing"],
          ["compare", "Compare groups"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => startRound(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${mode === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <section ref={activityRef} className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <p className="text-center text-xl font-bold text-foreground sm:text-2xl">{prompt}</p>
        <div className="mt-6 flex min-h-36 flex-wrap items-center justify-center gap-3 rounded-2xl bg-amber-50 p-4 dark:bg-amber-950/20">
          {question.kind === "compare" ? (
            <div className="grid w-full gap-4 sm:grid-cols-2">
              {([
                ["left", question.left],
                ["right", question.right],
              ] as const).map(([side, amount]) => (
                <button
                  key={side}
                  type="button"
                  aria-pressed={choice === side}
                  onClick={() => void answerQuestion(side)}
                  className={`rounded-2xl border-2 p-4 text-center ${choice === side ? "border-primary bg-primary/10" : "border-card-border bg-background"}`}
                >
                  <span className="block font-bold text-foreground">{side === "left" ? "Group A" : "Group B"}</span>
                  <span className="mt-2 flex flex-wrap justify-center gap-1">
                    {Array.from({ length: amount }, (_, index) => <Picture key={index} item={question.item} index={index} />)}
                  </span>
                </button>
              ))}
            </div>
          ) : Array.from({ length: question.amount }, (_, index) => (
            <Picture
              key={index}
              item={question.item}
              index={index}
              badge={tapped.includes(index) ? tapped.indexOf(index) + 1 : undefined}
              onClick={question.kind === "group" ? () => tapObject(index) : undefined}
            />
          ))}
        </div>

        {question.kind === "group" ? (
          <p className="mt-3 text-center text-lg font-bold text-primary" aria-live="polite">
            Counted: {tapped.length} / {question.amount}
          </p>
        ) : null}

        {question.kind !== "compare" ? (
          <div className="mt-5">
            <p className="mb-2 text-center font-semibold text-foreground">
              {question.kind === "group" ? "Choose how many you counted:" : "How many more do we need?"}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {objectOptions(question.kind === "group" ? question.amount : question.target - question.amount).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={choice === value}
                  onClick={() => void answerQuestion(value)}
                  className={`min-h-14 min-w-14 rounded-xl border-2 text-xl font-extrabold ${
                    choice === value ? value === questionAnswer() ? "border-emerald-600 bg-emerald-100 text-emerald-900" : "border-rose-500 bg-rose-100 text-rose-900" : "border-card-border bg-background text-foreground"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {feedback ? <p role="status" className="mt-4 text-center font-bold text-foreground">{feedback}</p> : null}
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => startRound()} className="min-h-12 rounded-xl bg-primary px-6 font-bold text-white hover:opacity-90">
            New question
          </button>
        </div>
      </section>
    </main>
    </>
  );
}
