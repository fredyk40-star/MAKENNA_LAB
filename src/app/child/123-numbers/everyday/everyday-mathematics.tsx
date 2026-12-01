"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import {
  calculateMoneyChange,
  calculateMoneyTotal,
  getFollowingWeekday,
  saveNumberProgress,
} from "@/lib/child-numbers";

const denominations = [
  { label: "50p", value: 50, kind: "coin" },
  { label: "GH₵ 1", value: 100, kind: "coin" },
  { label: "GH₵ 2", value: 200, kind: "coin" },
  { label: "GH₵ 5", value: 500, kind: "note" },
  { label: "GH₵ 10", value: 1000, kind: "note" },
] as const;

const shopItems = [
  { name: "mango", emoji: "🥭", price: 200 },
  { name: "banana", emoji: "🍌", price: 100 },
  { name: "pencil", emoji: "✏️", price: 300 },
  { name: "ball", emoji: "⚽", price: 500 },
] as const;

const clockTimes = ["3:00", "4:30", "6:00", "9:30"] as const;
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

const routines = [
  { activity: "Wake up and get ready for school", time: "morning" },
  { activity: "Eat lunch with your family", time: "afternoon" },
  { activity: "Look at the stars before bed", time: "night" },
  { activity: "Go to school and learn", time: "morning" },
  { activity: "Play outside after lunch", time: "afternoon" },
] as const;

type Mode = "money" | "time" | "days";
type DayTask = "week" | "routine";
type MoneyRecognitionQuestion = {
  kind: "money-recognition";
  prompt: string;
  answer: string;
  choices: string[];
  denomination: (typeof denominations)[number];
};
type MarketQuestion = {
  kind: "market";
  prompt: string;
  answer: string;
  choices: string[];
  items: Array<(typeof shopItems)[number]>;
  paid?: number;
  change?: number;
  total?: number;
};
type TimeQuestion = {
  kind: "time";
  prompt: string;
  answer: string;
  choices: string[];
  time: (typeof clockTimes)[number];
};
type RoutineQuestion = {
  kind: "routine";
  prompt: string;
  answer: string;
  choices: string[];
};
type Question = MoneyRecognitionQuestion | MarketQuestion | TimeQuestion | RoutineQuestion;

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

function formatMoney(pesewas: number): string {
  const cedis = Math.floor(pesewas / 100);
  const remainder = pesewas % 100;
  return remainder ? `GH₵ ${cedis}.${String(remainder).padStart(2, "0")}` : `GH₵ ${cedis}`;
}

function moneyChoices(answer: number): string[] {
  return shuffle([...new Set([answer, answer + 100, answer - 100, answer + 200, answer - 200].filter((value) => value >= 0))].map(formatMoney));
}

function makeMoneyQuestion(): MoneyRecognitionQuestion | MarketQuestion {
  if (Math.random() < 0.3) {
    const denomination = denominations[randomInt(0, denominations.length - 1)]!;
    return {
      kind: "money-recognition",
      prompt: `How much is this Ghanaian ${denomination.kind} worth?`,
      answer: denomination.label,
      choices: shuffle(denominations.map((item) => item.label)),
      denomination,
    };
  }

  if (Math.random() < 0.5) {
    const items = shuffle(shopItems).slice(0, 2);
    const total = calculateMoneyTotal(items.map((item) => item.price));
    return {
      kind: "market",
      prompt: "How much do both items cost altogether?",
      answer: formatMoney(total),
      choices: moneyChoices(total),
      items,
      total,
    };
  }

  const item = shopItems[randomInt(0, shopItems.length - 1)]!;
  const paid = item.price + 200;
  const change = calculateMoneyChange(paid, item.price);
  return {
    kind: "market",
    prompt: `You pay ${formatMoney(paid)} for the ${item.name}. How much change do you get?`,
    answer: formatMoney(change),
    choices: moneyChoices(change),
    items: [item],
    paid,
    change,
  };
}

function makeQuestion(mode: Mode, dayTask: DayTask): Question {
  if (mode === "money") return makeMoneyQuestion();
  if (mode === "time") {
    const time = clockTimes[randomInt(0, clockTimes.length - 1)]!;
    return { kind: "time", prompt: "What time does the clock show?", answer: time, choices: shuffle(clockTimes), time };
  }
  if (dayTask === "routine") {
    const routine = routines[randomInt(0, routines.length - 1)]!;
    return {
      kind: "routine",
      prompt: `When do you usually ${routine.activity.toLowerCase()}?`,
      answer: routine.time,
      choices: ["morning", "afternoon", "night"],
    };
  }
  return {
    kind: "routine",
    prompt: "Put the days of the week in order, starting with Monday.",
    answer: "Monday",
    choices: [],
  };
}

function AnalogClock({ time }: { time: string }) {
  const [hourText, minuteText] = time.split(":");
  const hour = Number(hourText);
  const minutes = Number(minuteText);
  const hourAngle = (hour % 12) * 30 + minutes * 0.5;
  const minuteAngle = minutes * 6;

  return (
    <svg viewBox="0 0 160 160" role="img" aria-label="Analogue clock" className="h-48 w-48">
      <circle cx="80" cy="80" r="70" fill="white" stroke="#0f766e" strokeWidth="6" />
      {Array.from({ length: 12 }, (_, index) => {
        const angle = index * 30 * Math.PI / 180;
        const x = 80 + Math.sin(angle) * 54;
        const y = 80 - Math.cos(angle) * 54;
        return <text key={index} x={x} y={y + 6} textAnchor="middle" fontSize="16" fontWeight="700" fill="#134e4a">{index || 12}</text>;
      })}
      <line x1="80" y1="80" x2="80" y2="47" stroke="#1e3a8a" strokeWidth="7" strokeLinecap="round" transform={`rotate(${hourAngle} 80 80)`} />
      <line x1="80" y1="80" x2="80" y2="30" stroke="#0f766e" strokeWidth="4" strokeLinecap="round" transform={`rotate(${minuteAngle} 80 80)`} />
      <circle cx="80" cy="80" r="5" fill="#0f172a" />
    </svg>
  );
}

function CurrencyCard({ denomination, showValue = true }: { denomination: (typeof denominations)[number]; showValue?: boolean }) {
  const isCoin = denomination.kind === "coin";
  return (
    <span
      role="img"
      aria-label={showValue ? denomination.label : `${denomination.kind}, value hidden`}
      className={`flex h-14 items-center justify-center font-extrabold text-emerald-950 ${isCoin ? "w-14 rounded-full border-4 border-amber-500 bg-amber-200" : "w-24 rounded-lg border-2 border-emerald-700 bg-emerald-200"}`}
    >
      {showValue ? denomination.label : <span aria-hidden="true">{isCoin ? "◉" : "▤"}</span>}
    </span>
  );
}

export default function EverydayMathematics() {
  const [mode, setMode] = useState<Mode>("money");
  const [dayTask, setDayTask] = useState<DayTask>("week");
  const [question, setQuestion] = useState<Question>(() => makeQuestion("money", "week"));
  const [selected, setSelected] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [orderedDays, setOrderedDays] = useState<number[]>([]);
  const [dayOptions, setDayOptions] = useState<number[]>(() => shuffle([0, 1, 2, 3, 4, 5, 6]));
  const saveStarted = useRef(false);

  const isWeekOrder = mode === "days" && dayTask === "week";

  function startChallenge(nextMode: Mode = mode, nextTask: DayTask = dayTask) {
    setMode(nextMode);
    setDayTask(nextTask);
    setQuestion(makeQuestion(nextMode, nextTask));
    setSelected(null);
    setMistakes(0);
    setComplete(false);
    setFeedback("");
    setSaveMessage("");
    setOrderedDays([]);
    setDayOptions(shuffle([0, 1, 2, 3, 4, 5, 6]));
    saveStarted.current = false;
  }

  async function saveProgress() {
    if (saveStarted.current) return;
    saveStarted.current = true;
    try {
      const activityKey = mode === "money" ? "everyday-money" : mode === "time" ? "everyday-time" : "everyday-days";
      await saveNumberProgress(activityKey, Math.max(0, 100 - mistakes * 10));
      setSaveMessage("Your everyday maths practice has been saved.");
    } catch {
      setSaveMessage("Great work. Progress could not be saved right now.");
    }
  }

  function chooseAnswer(answer: string) {
    if (complete) return;
    setSelected(answer);
    if (answer !== question.answer) {
      setMistakes((current) => current + 1);
      setFeedback("Not quite. Think it through and try another answer.");
      speakText("Not quite. Think it through and try again.");
      return;
    }
    const message = `Correct! ${question.answer}.`;
    setComplete(true);
    setFeedback(message);
    speakText(message);
    void saveProgress();
  }

  function chooseDay(dayIndex: number) {
    if (complete || orderedDays.includes(dayIndex)) return;
    const expected = orderedDays.length === 0 ? 0 : getFollowingWeekday(orderedDays[orderedDays.length - 1]!);
    if (dayIndex !== expected) {
      setMistakes((current) => current + 1);
      const expectedDay = weekdays[expected]!;
      setFeedback(`Try again. The next day is ${expectedDay}.`);
      speakText(`Try again. The next day is ${expectedDay}.`);
      return;
    }

    const nextDays = [...orderedDays, dayIndex];
    setOrderedDays(nextDays);
    if (nextDays.length === weekdays.length) {
      setComplete(true);
      setFeedback("Wonderful! You put all seven days in the right order.");
      speakText("Wonderful! You put all seven days in the right order.");
      void saveProgress();
      return;
    }
    setFeedback(`Good job! ${weekdays[dayIndex]} comes next.`);
    speakText(`${weekdays[dayIndex]} comes next.`);
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">Everyday Mathematics</h1>
        <p className="mt-2 text-white/90">Use maths at the market, read the clock, and learn about your week.</p>
        <SpeakButton text="Practise Ghana cedi money, telling time, days of the week, and daily routines." label="Hear instructions" className="border border-white/30 bg-white/15 text-white" />
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Choose an everyday maths activity">
        {([
          ["money", "Money Maths"],
          ["time", "Telling Time"],
          ["days", "Days & Routines"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => startChallenge(key, key === "days" ? "week" : dayTask)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${mode === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {mode === "days" ? (
        <nav className="flex flex-wrap gap-2" aria-label="Choose a days and routines activity">
          {([
            ["week", "Order the weekdays"],
            ["routine", "Daily routines"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={dayTask === key}
              onClick={() => startChallenge("days", key)}
              className={`min-h-10 rounded-full px-4 text-sm font-bold ${dayTask === key ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-center text-xl font-bold text-foreground">{question.prompt}</h2>
        <div className="mx-auto mt-5 flex min-h-44 max-w-2xl flex-col items-center justify-center gap-4 rounded-2xl bg-amber-50 p-4 dark:bg-amber-950/20">
          {question.kind === "money-recognition" ? (
            <div className="text-center">
              <CurrencyCard denomination={question.denomination} showValue={false} />
              <p className="mt-2 text-sm font-semibold text-foreground/70">A Ghana cedi {question.denomination.kind}</p>
            </div>
          ) : null}
          {question.kind === "market" ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {question.items.map((item) => (
                <div key={item.name} className="min-w-28 rounded-2xl border border-card-border bg-background p-4 text-center">
                  <p className="text-4xl" aria-hidden="true">{item.emoji}</p>
                  <p className="font-bold capitalize text-foreground">{item.name}</p>
                  <p className="text-sm font-semibold text-emerald-700">{formatMoney(item.price)}</p>
                </div>
              ))}
              {question.paid ? (
                <div className="rounded-xl border-2 border-emerald-600 bg-emerald-100 px-4 py-3 text-center font-bold text-emerald-950">
                  Paid: {formatMoney(question.paid)}
                </div>
              ) : null}
              {question.total ? (
                <div className="rounded-xl border-2 border-sky-600 bg-sky-100 px-4 py-3 text-center font-bold text-sky-950">
                  Add both prices
                </div>
              ) : null}
            </div>
          ) : null}
          {question.kind === "time" && complete ? (
            <>
              <AnalogClock time={question.time} />
              {complete ? <p className="rounded-xl bg-white px-5 py-2 text-2xl font-black text-teal-900" aria-label={`Digital time ${question.time}`}>{question.time}</p> : null}
              <p className="text-sm font-semibold text-foreground/70">The long hand shows minutes. The short hand shows hours.</p>
            </>
          ) : null}
          {question.kind === "routine" && !isWeekOrder ? (
            <div className="rounded-2xl border border-card-border bg-background p-5 text-center">
              <p className="text-4xl" aria-hidden="true">🌞 🏫 🌙</p>
              <p className="mt-2 max-w-lg font-semibold text-foreground">Morning, afternoon, or night?</p>
            </div>
          ) : null}
          {isWeekOrder ? (
            <div className="w-full max-w-2xl rounded-2xl border border-card-border bg-background p-4">
              <p className="mb-3 text-center text-sm font-semibold text-foreground/70">Days in order</p>
              <ol className="flex flex-wrap justify-center gap-2" aria-label="Weekdays placed in order">
                {orderedDays.map((dayIndex, index) => (
                  <li key={dayIndex} className="rounded-full bg-emerald-100 px-3 py-2 text-sm font-bold text-emerald-900">{index + 1}. {weekdays[dayIndex]}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>

        {isWeekOrder ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {dayOptions.map((dayIndex) => (
              <button
                key={dayIndex}
                type="button"
                aria-pressed={orderedDays.includes(dayIndex)}
                disabled={complete || orderedDays.includes(dayIndex)}
                onClick={() => chooseDay(dayIndex)}
                className="min-h-12 rounded-xl border-2 border-card-border bg-background px-3 py-2 font-bold text-foreground transition hover:bg-foreground/5 disabled:opacity-50"
              >
                {weekdays[dayIndex]}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {question.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={selected === choice}
                disabled={complete}
                onClick={() => chooseAnswer(choice)}
                className="flex min-h-14 items-center justify-center rounded-xl border-2 border-card-border bg-background px-3 py-2 font-bold text-foreground transition hover:bg-foreground/5 disabled:cursor-default"
              >
                {question.kind === "money-recognition"
                  ? <CurrencyCard denomination={denominations.find((item) => item.label === choice)!} />
                  : choice}
              </button>
            ))}
          </div>
        )}

        {feedback ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{feedback}</p> : null}
        {saveMessage ? <p role="status" className="mt-2 text-center text-sm text-foreground/70">{saveMessage}</p> : null}
        {complete ? (
          <button
            type="button"
            onClick={() => startChallenge()}
            className="mt-4 min-h-12 w-full rounded-xl bg-primary px-4 py-3 font-bold text-white hover:opacity-90"
          >
            {isWeekOrder ? "Order the days again" : "Try another challenge"}
          </button>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {question.kind === "time" ? (
          <SpeakButton
            text={question.time.endsWith(":00") ? `${question.time.split(":")[0]} o'clock` : `half past ${question.time.split(":")[0]}`}
            label="Hear the time"
          />
        ) : null}
        <Link href="/child/123-numbers" className="rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5">
          Back to 123 Numbers World
        </Link>
      </div>
    </main>
  );
}
