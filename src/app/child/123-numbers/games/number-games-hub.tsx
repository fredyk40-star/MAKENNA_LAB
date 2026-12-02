"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { useAutoSpeak } from "@/hooks/use-auto-speak";
import { useGestures } from "@/hooks/use-gestures";
import { calculateMoneyChange, numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const marketItems = [
  { name: "mango", emoji: "🥭", price: 200 },
  { name: "banana", emoji: "🍌", price: 100 },
  { name: "pencil", emoji: "✏️", price: 300 },
  { name: "ball", emoji: "⚽", price: 500 },
] as const;

type GameTab = "bubbles" | "detective" | "ten-frame" | "market";
type ChoiceQuestion = {
  kind: Exclude<GameTab, "bubbles">;
  prompt: string;
  answer: string;
  choices: string[];
  count?: number;
  item?: (typeof marketItems)[number];
  paid?: number;
  change?: number;
};
type BubbleStep = 1 | 2 | 5;

const GAME_TABS: ReadonlyArray<readonly [GameTab, string]> = [
  ["bubbles", "Bubble Pop"],
  ["detective", "Number Detective"],
  ["ten-frame", "Ten-Frame Match"],
  ["market", "Market Change"],
];
const SERVER_QUESTION: ChoiceQuestion = {
  kind: "detective",
  prompt: "Find the number after 5.",
  answer: "6",
  choices: ["6", "5", "7", "8"],
};
const SERVER_BUBBLE_ROUND = {
  targets: Array.from({ length: 10 }, (_, index) => index + 1),
  bubbles: Array.from({ length: 10 }, (_, index) => index + 1),
};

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

function numberChoices(answer: number, max = 30): string[] {
  const choices = new Set([answer]);
  for (const candidate of [answer - 1, answer + 1, answer + 2, answer - 2, 0, max]) {
    if (candidate >= 0 && candidate <= max && choices.size < 4) choices.add(candidate);
  }
  for (let candidate = 0; choices.size < 4 && candidate <= max; candidate += 1) choices.add(candidate);
  return shuffle([...choices].map(String));
}

function formatMoney(pesewas: number): string {
  const cedis = Math.floor(pesewas / 100);
  const remainder = pesewas % 100;
  return remainder ? `GH₵ ${cedis}.${String(remainder).padStart(2, "0")}` : `GH₵ ${cedis}`;
}

function moneyChoices(answer: number): string[] {
  const candidates = new Set([answer, answer + 100, answer - 100, answer + 200, answer - 200].filter((value) => value >= 0));
  for (let amount = 0; candidates.size < 4; amount += 100) candidates.add(amount);
  return shuffle([...candidates].map(formatMoney));
}

function makeQuestion(game: Exclude<GameTab, "bubbles">): ChoiceQuestion {
  if (game === "detective") {
    if (Math.random() < 0.5) {
      const number = randomInt(5, 28);
      return {
        kind: game,
        prompt: `Find the number after ${number}.`,
        answer: String(number + 1),
        choices: numberChoices(number + 1),
      };
    }
    const left = randomInt(1, 8);
    const right = randomInt(1, 8);
    return {
      kind: game,
      prompt: `What is ${numberToWords(left)} plus ${numberToWords(right)}?`,
      answer: String(left + right),
      choices: numberChoices(left + right),
    };
  }

  if (game === "ten-frame") {
    const count = randomInt(1, 10);
    return {
      kind: game,
      prompt: "How many apples are in the ten-frame?",
      answer: String(count),
      choices: numberChoices(count, 10),
      count,
    };
  }

  const item = marketItems[randomInt(0, marketItems.length - 1)]!;
  const possiblePayments = [500, 1000].filter((amount) => amount > item.price);
  const paid = possiblePayments[randomInt(0, possiblePayments.length - 1)]!;
  const change = calculateMoneyChange(paid, item.price);
  return {
    kind: game,
    prompt: `You pay ${formatMoney(paid)} for the ${item.name}. Choose the correct change.`,
    answer: formatMoney(change),
    choices: moneyChoices(change),
    item,
    paid,
    change,
  };
}

function makeBubbleRound(step: BubbleStep) {
  const targets = Array.from({ length: 10 }, (_, index) => (index + 1) * step);
  const maximum = targets[targets.length - 1]!;
  const distractorPool = Array.from({ length: maximum }, (_, index) => index + 1)
    .filter((number) => !targets.includes(number));
  return {
    targets,
    bubbles: shuffle([...targets, ...shuffle(distractorPool).slice(0, 6)]),
  };
}

function badgeName(key: string) {
  const names: Record<string, string> = {
    number_explorer_0_10: "Number Explorer",
    counting_champion: "Counting Champion",
    ten_frame_master: "Ten-Frame Master",
    pattern_detective: "Pattern Detective",
    cedi_shopper: "Cedi Shopper",
    maths_star: "Maths Star",
  };
  return names[key] ?? "Maths badge";
}

export default function NumberGamesHub() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const initialQuestion = useMemo(
    () => (mounted ? makeQuestion("detective") : SERVER_QUESTION),
    [mounted],
  );
  const initialBubbleRound = useMemo(
    () => (mounted ? makeBubbleRound(1) : SERVER_BUBBLE_ROUND),
    [mounted],
  );
  const gameTabsRef = useRef<HTMLElement>(null);
  const gamePanelRef = useRef<HTMLElement>(null);
  const bubbleGridRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<GameTab>("bubbles");
  const [questionOverride, setQuestion] = useState<ChoiceQuestion | null>(null);
  const [bubbleStep, setBubbleStep] = useState<BubbleStep>(1);
  const [bubbleRoundOverride, setBubbleRound] = useState<ReturnType<typeof makeBubbleRound> | null>(null);
  const [nextBubble, setNextBubble] = useState(0);
  const [popped, setPopped] = useState<Set<number>>(() => new Set());
  const [bubbleStarted, setBubbleStarted] = useState(false);
  const [timed, setTimed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [timedOut, setTimedOut] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("Pop the numbers in order!");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);
  const question = questionOverride ?? initialQuestion;
  const bubbleRound = bubbleRoundOverride ?? initialBubbleRound;
  const instruction = game === "bubbles"
    ? `Pop the numbers in order. Count by ${bubbleStep}s.`
    : question.prompt;

  useAutoSpeak(instruction, { enabled: mounted, delay: 500, once: false });
  useGestures(gameTabsRef, {
    onSwipeLeft: () => moveGameTab(1),
    onSwipeRight: () => moveGameTab(-1),
  });
  useGestures(gamePanelRef, {
    onSwipeLeft: () => {
      if (game === "ten-frame") startGame("ten-frame");
    },
  });
  useGestures(bubbleGridRef, {
    onLongPress: ({ target }) => {
      if (!(target instanceof Element)) return;
      const bubble = target.closest<HTMLElement>("[data-bubble-value]");
      if (bubble?.dataset.bubbleValue) speakText(`Number ${bubble.dataset.bubbleValue}`);
    },
  });

  useEffect(() => {
    const countdownActive = game === "ten-frame" || (game === "bubbles" && timed);
    if (!countdownActive || complete || timedOut || (game === "bubbles" && !bubbleStarted)) return;
    const timer = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        setTimedOut(true);
        setFeedback(game === "ten-frame" ? "Time is up! Try another ten-frame." : "Time is up! Try a relaxed round or start again.");
      } else {
        setSecondsLeft(secondsLeft - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [game, timed, complete, timedOut, bubbleStarted, secondsLeft]);

  function startGame(nextGame: GameTab = game, nextStep: BubbleStep = bubbleStep, nextTimed = timed) {
    setGame(nextGame);
    setBubbleStep(nextStep);
    setBubbleRound(makeBubbleRound(nextStep));
    setNextBubble(0);
    setPopped(new Set());
    setBubbleStarted(false);
    setTimed(nextTimed);
    setSecondsLeft(nextGame === "ten-frame" ? 15 : 30);
    setTimedOut(false);
    if (nextGame !== "bubbles") setQuestion(makeQuestion(nextGame));
    setSelected(null);
    setMistakes(0);
    setComplete(false);
    setFeedback(nextGame === "bubbles" ? "Pop the numbers in order!" : "");
    setSaveMessage("");
    saveStarted.current = false;
  }

  function moveGameTab(direction: -1 | 1) {
    const currentIndex = GAME_TABS.findIndex(([key]) => key === game);
    const nextTab = GAME_TABS[currentIndex + direction];
    if (nextTab) startGame(nextTab[0]);
  }

  async function saveGame(key: "number-game-bubbles" | "number-game-detective" | "number-game-ten-frame" | "number-game-market") {
    if (saveStarted.current) return;
    saveStarted.current = true;
    try {
      const result = await saveNumberProgress(key, Math.max(0, 100 - mistakes * 10));
      const earned = result.newlyUnlockedBadges.map(badgeName);
      setSaveMessage(earned.length ? `Progress saved! New badge: ${earned.join(", ")}.` : "Your game progress has been saved.");
    } catch {
      setSaveMessage("Great game! Progress could not be saved right now.");
    }
  }

  function popBubble(value: number) {
    if (complete || timedOut || popped.has(value)) return;
    setBubbleStarted(true);
    const target = bubbleRound.targets[nextBubble];
    if (value !== target) {
      setMistakes((current) => current + 1);
      setFeedback(`Find ${target} next. Count by ${bubbleStep}s.`);
      speakText(`Find ${target} next.`);
      return;
    }

    const nextPopped = new Set(popped);
    nextPopped.add(value);
    setPopped(nextPopped);
    const nextIndex = nextBubble + 1;
    setNextBubble(nextIndex);
    if (nextIndex === bubbleRound.targets.length) {
      setComplete(true);
      setFeedback("Amazing! You popped every number in order.");
      speakText("Amazing! You popped every number in order.");
      void saveGame("number-game-bubbles");
    } else {
      const nextTarget = bubbleRound.targets[nextIndex]!;
      setFeedback(`Great pop! Find ${nextTarget} next.`);
      speakText(String(value));
    }
  }

  function chooseAnswer(answer: string) {
    if (complete || timedOut) return;
    setSelected(answer);
    if (answer !== question.answer) {
      setMistakes((current) => current + 1);
      setFeedback("Not quite. Listen, count, or check the price and try again.");
      speakText("Not quite. Try again.");
      return;
    }
    setComplete(true);
    setFeedback(`Correct! ${question.answer}.`);
    speakText(`Correct! ${question.answer}.`);
    const keys = {
      detective: "number-game-detective",
      "ten-frame": "number-game-ten-frame",
      market: "number-game-market",
    } as const;
    void saveGame(keys[question.kind]);
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-700 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">Mathematics Games</h1>
        <p className="mt-2 text-white/90">Play, think, and earn Maths World badges.</p>
        <SpeakButton text="Choose a mathematics game. Count bubbles, solve clues, match ten-frames, or shop at the market." label="Hear instructions" className="border border-white/30 bg-white/15 text-white" />
      </header>

      <nav ref={gameTabsRef} className="flex flex-wrap gap-2" aria-label="Choose a mathematics game">
        {GAME_TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={game === key}
            onClick={() => startGame(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${game === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <section ref={gamePanelRef} className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        {game === "bubbles" ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Pop in counting order</h2>
                <p className="mt-1 text-sm text-foreground/65">Find the next number. Wrong bubbles stay for another try.</p>
              </div>
              <p className="rounded-full bg-primary/10 px-4 py-2 font-bold text-primary" aria-live="polite">
                {timed ? `${secondsLeft} seconds` : "Relaxed mode"}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label htmlFor="bubble-step" className="text-sm font-semibold text-foreground">Count by</label>
              <select
                id="bubble-step"
                value={bubbleStep}
                onChange={(event) => {
                  const step = Number(event.target.value);
                  if (step === 1 || step === 2 || step === 5) {
                    startGame("bubbles", step, timed);
                  }
                }}
                className="min-h-10 rounded-lg border border-card-border bg-background px-3 text-foreground"
              >
                {[1, 2, 5].map((step) => <option key={step} value={step}>{step}</option>)}
              </select>
              <button
                type="button"
                aria-pressed={timed}
                onClick={() => startGame("bubbles", bubbleStep, !timed)}
                className="min-h-10 rounded-full border border-card-border bg-background px-4 text-sm font-semibold text-foreground"
              >
                {timed ? "Switch to relaxed" : "Try 30-second challenge"}
              </button>
            </div>
            <p className="mt-3 text-center font-semibold text-foreground" aria-live="polite">
              {nextBubble < bubbleRound.targets.length ? `Next: ${bubbleRound.targets[nextBubble]}` : "All bubbles popped!"}
            </p>
            <div ref={bubbleGridRef} className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {bubbleRound.bubbles.map((value, index) => (
                <button
                  key={`${value}-${index}`}
                  type="button"
                  aria-label={`Pop number ${value}${popped.has(value) ? ", popped" : ""}`}
                  aria-pressed={popped.has(value)}
                  data-bubble-value={value}
                  disabled={complete || timedOut || popped.has(value)}
                  onClick={() => popBubble(value)}
                  className={`min-h-16 rounded-full border-4 font-black text-white shadow-lg transition active:scale-95 disabled:opacity-40 ${
                    index % 4 === 0 ? "border-sky-300 bg-sky-500" : index % 4 === 1 ? "border-pink-300 bg-pink-500" : index % 4 === 2 ? "border-amber-300 bg-amber-500" : "border-emerald-300 bg-emerald-600"
                  }`}
                >
                  {popped.has(value) ? "✓" : value}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 className="text-center text-xl font-bold text-foreground">{question.prompt}</h2>
            {game === "ten-frame" ? <p className="mt-1 text-center text-sm font-semibold text-primary" aria-live="polite">Speed round: {secondsLeft} seconds</p> : null}
            <div className="mx-auto mt-5 flex min-h-40 max-w-xl flex-wrap items-center justify-center gap-3 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/20">
              {question.kind === "detective" ? (
                <SpeakButton text={question.prompt} label="Listen to the clue" />
              ) : null}
              {question.kind === "ten-frame" ? (
                <div className="grid w-full max-w-64 grid-cols-5 gap-2" role="img" aria-label={`Ten-frame with ${question.count} apples`}>
                  {Array.from({ length: 10 }, (_, index) => (
                    <span key={index} className="flex aspect-square items-center justify-center rounded-lg border border-card-border bg-background">
                      {index < (question.count ?? 0) ? <Image src="/images/apple.png" alt="" width={32} height={32} className="h-7 w-7 object-contain" /> : null}
                    </span>
                  ))}
                </div>
              ) : null}
              {question.kind === "market" && question.item ? (
                <div className="rounded-2xl border border-card-border bg-background p-5 text-center">
                  <p className="text-5xl" aria-hidden="true">{question.item.emoji}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const item = question.item;
                      if (item) speakText(`${item.name} costs ${formatMoney(item.price)}.`);
                    }}
                    className="mt-2 rounded-lg px-2 py-1 font-bold capitalize text-foreground hover:bg-foreground/5"
                  >
                    {question.item.name}: {formatMoney(question.item.price)}
                  </button>
                  <p className="text-sm font-semibold text-foreground/70">You paid {formatMoney(question.paid ?? 0)}</p>
                </div>
              ) : null}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {question.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={selected === choice}
                  disabled={complete || timedOut}
                  onClick={() => chooseAnswer(choice)}
                  className="min-h-14 rounded-xl border-2 border-card-border bg-background px-3 py-2 font-bold text-foreground hover:bg-foreground/5 disabled:opacity-60"
                >
                  {choice}
                </button>
              ))}
            </div>
          </>
        )}

        {feedback ? <p role="status" aria-live="polite" className="mt-4 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{feedback}</p> : null}
        {saveMessage ? <p role="status" className="mt-2 text-center text-sm text-foreground/70">{saveMessage}</p> : null}
        {(complete || timedOut) ? (
          <button type="button" onClick={() => startGame()} className="mt-4 min-h-12 w-full rounded-xl bg-primary px-4 py-3 font-bold text-white hover:opacity-90">
            Play another round
          </button>
        ) : null}
      </section>

      <Link href="/child/123-numbers" className="self-center rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5">
        Back to 123 Numbers World
      </Link>
    </main>
  );
}
