"use client";

import { useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { saveNumberProgress } from "@/lib/child-numbers";

type LabId = "paperclips" | "estimate" | "ruler" | "balance" | "capacity";

const LABS: { id: LabId; name: string; icon: string; description: string }[] = [
  { id: "paperclips", name: "Paperclip measuring", icon: "📎", description: "Measure with paperclips" },
  { id: "estimate", name: "Estimation station", icon: "🔍", description: "Guess first, then check" },
  { id: "ruler", name: "Read the ruler", icon: "📏", description: "Find the centimetres" },
  { id: "balance", name: "Balance scale", icon: "⚖️", description: "Which side is heavier?" },
  { id: "capacity", name: "Pour and compare", icon: "🥛", description: "Which holds more?" },
];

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

type LabProps = { onComplete: (message: string) => void };

function FeedbackMessage({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
      {text}
    </p>
  );
}

function PaperclipLab({ onComplete }: LabProps) {
  const [target] = useState(() => randomInt(4, 9));
  const [placed, setPlaced] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const choices = useState(() => shuffle([target, target - 1, target + 1, target + 2]))[0];

  function choose(value: number) {
    if (picked !== null) return;
    setPicked(value);
    if (value === target) {
      const message = `Correct! The pencil is ${target} paperclips long. A paperclip is a non-standard unit.`;
      setFeedback(message);
      speakText(message);
      onComplete(`Non-standard units: the pencil is ${target} paperclips long.`);
      return;
    }
    setFeedback("Count the paperclips one by one, then try again.");
    speakText("Count the paperclips one by one, then try again.");
    setPicked(null);
  }

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground">How many paperclips long is the pencil?</h3>
      <p className="mt-1 text-sm text-foreground/70">Tap the tray to line paperclips beside the pencil, then count them.</p>

      <div className="mx-auto mt-4 max-w-xl overflow-x-auto rounded-2xl border border-card-border bg-background p-4">
        <div className="flex items-end gap-3" style={{ width: `${target * 36 + 24}px` }}>
          <div className="relative" style={{ width: `${target * 36}px` }}>
            <div className="h-6 rounded-sm bg-gradient-to-r from-amber-300 to-amber-400 shadow-sm" />
            <div className="absolute -left-2 top-0 h-6 w-3 rounded-l-sm bg-rose-400" />
            <p className="mt-1 text-center text-xs font-semibold text-foreground/60">Pencil</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1" aria-live="polite" aria-label={`${placed} paperclips placed`}>
          {Array.from({ length: target }, (_, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={`flex h-8 w-8 items-center justify-center rounded-md border text-base ${
                index < placed ? "border-sky-400 bg-sky-100" : "border-dashed border-card-border text-transparent"
              }`}
            >
              📎
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setPlaced((current) => Math.min(target, current + 1))}
            className="min-h-10 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:opacity-90"
          >
            Add a paperclip
          </button>
          <button
            type="button"
            onClick={() => setPlaced((current) => Math.max(0, current - 1))}
            className="min-h-10 rounded-lg border border-card-border bg-card px-4 text-sm font-bold text-foreground hover:bg-foreground/5"
          >
            Take one away
          </button>
        </div>
        <p className="mt-2 text-sm font-semibold text-foreground/70">Paperclips placed: {placed}</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => choose(choice)}
            className={`min-h-14 rounded-xl border-2 font-bold ${
              picked === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {choice}
          </button>
        ))}
      </div>
      <FeedbackMessage text={feedback} />
    </div>
  );
}

function EstimateLab({ onComplete }: LabProps) {
  const [target] = useState(() => randomInt(3, 8));
  const [guess, setGuess] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const choices = useState(() => shuffle([target, Math.max(1, target - 1), target + 1, target + 2]))[0];

  function choose(value: number) {
    if (guess !== null) return;
    setGuess(value);
    const difference = Math.abs(value - target);
    if (difference === 0) {
      const message = `Spot on! The kente strip is ${target} cm long.`;
      setFeedback(message);
      speakText(message);
      onComplete(`Estimation: the kente strip is ${target} cm long.`);
      return;
    }
    if (difference === 1) {
      const message = `Very close! The kente strip is ${target} cm long. You guessed ${value} cm.`;
      setFeedback(message);
      speakText(message);
      onComplete(`Estimation: a close guess. The kente strip is ${target} cm long.`);
      return;
    }
    setFeedback(`The kente strip is ${target} cm long. Look at the ruler and count again.`);
    speakText(`The kente strip is ${target} cm long. Look at the ruler and count again.`);
  }

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground">Guess how long the kente strip is</h3>
      <p className="mt-1 text-sm text-foreground/70">Make your best estimate, then check with the ruler.</p>

      <div className="mx-auto mt-4 max-w-xl rounded-2xl border border-card-border bg-background p-4">
        <div
          className="h-10 rounded-md border-2 border-amber-700 bg-[repeating-linear-gradient(90deg,#fbbf24_0_10px,#22c55e_10px_20px,#ef4444_20px_30px)]"
          style={{ width: `${target * 28}px` }}
          role="img"
          aria-label="A strip of kente cloth"
        />
        <p className="mt-2 text-sm font-semibold text-foreground/70">Kente strip</p>
        {guess !== null ? (
          <svg viewBox="0 0 300 60" className="mt-3 w-full max-w-md" role="img" aria-label={`Ruler showing the strip is ${target} centimetres`}>
            <rect x="10" y="24" width="280" height="18" fill="#fef3c7" stroke="#92400e" strokeWidth="2" />
            {Array.from({ length: 11 }, (_, index) => (
              <g key={index}>
                <line x1={10 + index * 28} y1="24" x2={10 + index * 28} y2={index % 1 === 0 ? 36 : 32} stroke="#92400e" strokeWidth="2" />
                <text x={10 + index * 28} y="18" fontSize="10" textAnchor="middle" fill="#92400e">{index}</text>
              </g>
            ))}
            <line x1={10 + target * 28} y1="12" x2={10 + target * 28} y2="52" stroke="#dc2626" strokeWidth="3" />
            <text x={10 + target * 28} y="60" fontSize="11" textAnchor="middle" fill="#dc2626" fontWeight="700">{target} cm</text>
          </svg>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => choose(choice)}
            className={`min-h-14 rounded-xl border-2 font-bold ${
              guess === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {choice} cm
          </button>
        ))}
      </div>
      <FeedbackMessage text={feedback} />
    </div>
  );
}

function RulerLab({ onComplete }: LabProps) {
  const [length] = useState(() => randomInt(3, 8));
  const [start] = useState(() => (Math.random() < 0.5 ? 0 : randomInt(1, 2)));
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const choices = useState(() => shuffle([length, length - 1, length + 1, length + 2]))[0];
  const end = start + length;

  function choose(value: number) {
    if (picked !== null) return;
    setPicked(value);
    if (value === length) {
      const message = end === length
        ? `Correct! The crayon ends at ${length} cm, so it is ${length} cm long.`
        : `Correct! Start at ${start} cm and count to ${end} cm. That is ${length} cm long.`;
      setFeedback(message);
      speakText(message);
      onComplete(`Ruler reading: ${length} cm.`);
      return;
    }
    setFeedback(`Count the spaces between the marks, not the marks. The crayon is ${length} cm long.`);
    speakText(`Count the spaces between the marks. The crayon is ${length} centimetres long.`);
    setPicked(null);
  }

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground">How long is the crayon?</h3>
      <p className="mt-1 text-sm text-foreground/70">Line up with the ruler and read the centimetres.</p>

      <div className="mx-auto mt-4 max-w-2xl overflow-x-auto rounded-2xl border border-card-border bg-background p-4">
        <svg viewBox="0 0 360 110" className="w-full min-w-[320px]" role="img" aria-label="Ruler with a crayon on it">
          <rect x="10" y="55" width="336" height="34" fill="#fef3c7" stroke="#92400e" strokeWidth="2" rx="3" />
          {Array.from({ length: 13 }, (_, index) => (
            <g key={index}>
              <line x1={10 + index * 28} y1="55" x2={10 + index * 28} y2="75" stroke="#92400e" strokeWidth="2" />
              <text x={10 + index * 28} y="94" fontSize="11" textAnchor="middle" fill="#92400e">{index}</text>
            </g>
          ))}
          <rect x={10 + start * 28} y="22" width={length * 28} height="22" rx="4" fill="#f87171" stroke="#991b1b" strokeWidth="2" />
          <polygon points={`${10 + end * 28},22 ${10 + end * 28 + 12},33 ${10 + end * 28},44`} fill="#fca5a5" stroke="#991b1b" strokeWidth="2" />
          <text x={10 + (start + length / 2) * 28} y="17" fontSize="12" textAnchor="middle" fill="#7f1d1d" fontWeight="700">crayon</text>
        </svg>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => choose(choice)}
            className={`min-h-14 rounded-xl border-2 font-bold ${
              picked === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {choice} cm
          </button>
        ))}
      </div>
      <FeedbackMessage text={feedback} />
    </div>
  );
}

const BALANCE_ITEMS = [
  { label: "Bag of rice", emoji: "🍚", unit: "kg" },
  { label: "Basket of mangoes", emoji: "🥭", unit: "kg" },
  { label: "Bag of gari", emoji: "🥣", unit: "kg" },
  { label: "School bag", emoji: "🎒", unit: "kg" },
];

function BalanceLab({ onComplete }: LabProps) {
  const [left] = useState(() => randomInt(1, 6));
  const [right] = useState(() => randomInt(1, 6));
  const [items] = useState(() => shuffle(BALANCE_ITEMS).slice(0, 2));
  const [picked, setPicked] = useState<"left" | "right" | "same" | null>(null);
  const [feedback, setFeedback] = useState("");
  const answer: "left" | "right" | "same" = left === right ? "same" : left > right ? "left" : "right";
  const tilt = picked ? (answer === "left" ? -12 : answer === "right" ? 12 : 0) : 0;

  function choose(value: "left" | "right" | "same") {
    if (picked !== null) return;
    setPicked(value);
    const leftItem = items[0]!;
    const rightItem = items[1]!;
    if (value === answer) {
      const message = left === right
        ? `Correct! Both sides weigh ${left} kg, so the scale stays level.`
        : `Correct! ${left > right ? leftItem.label : rightItem.label} is heavier.`;
      setFeedback(message);
      speakText(message);
      onComplete("Balance scale: compared two weights.");
      return;
    }
    setFeedback(`${leftItem.label} is ${left} kg and ${rightItem.label} is ${right} kg. Compare the numbers and try again.`);
    speakText("Compare the two weights and try again.");
    setPicked(null);
  }

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground">Which side is heavier?</h3>
      <p className="mt-1 text-sm text-foreground/70">Read the kilograms on each side of the balance scale.</p>

      <div className="mx-auto mt-4 max-w-lg rounded-2xl border border-card-border bg-background p-4">
        <svg viewBox="0 0 300 160" className="w-full" role="img" aria-label="A balance scale with two pans">
          <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "150px 60px", transition: "transform 600ms ease" }}>
            <line x1="50" y1="60" x2="250" y2="60" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
            <line x1="150" y1="60" x2="50" y2="110" stroke="#64748b" strokeWidth="2" />
            <line x1="150" y1="60" x2="250" y2="110" stroke="#64748b" strokeWidth="2" />
            <circle cx="150" cy="60" r="7" fill="#334155" />
          </g>
          <line x1="150" y1="60" x2="150" y2="140" stroke="#475569" strokeWidth="7" />
          <rect x="110" y="140" width="80" height="9" rx="4" fill="#334155" />
          <g>
            <text x="52" y="124" textAnchor="middle" fontSize="22">{items[0]!.emoji}</text>
            <text x="52" y="146" textAnchor="middle" fontSize="11" fill="#334155" fontWeight="700">{left} {items[0]!.unit}</text>
            <text x="248" y="124" textAnchor="middle" fontSize="22">{items[1]!.emoji}</text>
            <text x="248" y="146" textAnchor="middle" fontSize="11" fill="#334155" fontWeight="700">{right} {items[1]!.unit}</text>
          </g>
        </svg>
        <p className="text-center text-sm text-foreground/70">
          {items[0]!.label} · {left} kg &nbsp;|&nbsp; {items[1]!.label} · {right} kg
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {([
          ["left", "Left side"],
          ["right", "Right side"],
          ["same", "Same weight"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            className={`min-h-14 rounded-xl border-2 px-2 text-sm font-bold ${
              picked === value ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <FeedbackMessage text={feedback} />
    </div>
  );
}

const CAPACITY_ITEMS = [
  { label: "Cup", emoji: "🥛", capacity: 200 },
  { label: "Calabash bowl", emoji: "🥣", capacity: 500 },
  { label: "Jug", emoji: "🫗", capacity: 1000 },
  { label: "Bucket", emoji: "🪣", capacity: 5000 },
];

function CapacityLab({ onComplete }: LabProps) {
  const [items] = useState(() => {
    const sorted = shuffle(CAPACITY_ITEMS).slice(0, 2).sort((a, b) => a.capacity - b.capacity);
    return sorted;
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [poured, setPoured] = useState(false);
  const [feedback, setFeedback] = useState("");
  const larger = items[1]!;

  function choose(label: string) {
    if (picked !== null) return;
    setPicked(label);
    if (label === larger.label) {
      const message = `Correct! The ${larger.label.toLowerCase()} holds more. It holds ${larger.capacity} ml.`;
      setFeedback(message);
      speakText(message);
      setPoured(true);
      onComplete(`Capacity: the ${larger.label.toLowerCase()} holds more.`);
      return;
    }
    setFeedback(`The ${larger.label.toLowerCase()} holds more. Look at the millilitres and try again.`);
    speakText(`The ${larger.label.toLowerCase()} holds more. Look at the millilitres and try again.`);
    setPicked(null);
  }

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground">Which container holds more water?</h3>
      <p className="mt-1 text-sm text-foreground/70">Compare the millilitres, then pour to check.</p>

      <div className="mx-auto mt-4 flex max-w-lg items-end justify-center gap-8 rounded-2xl border border-card-border bg-background p-4">
        {items.map((item) => {
          const height = 30 + (item.capacity / larger.capacity) * 90;
          return (
            <div key={item.label} className="flex flex-col items-center">
              <div className="relative flex h-32 w-20 items-end justify-center">
                <div className="absolute inset-x-0 bottom-0 top-0 rounded-b-xl border-4 border-t-0 border-sky-700 bg-sky-50 dark:bg-sky-950/40" />
                <div
                  className="relative w-full rounded-b-lg bg-sky-400 transition-all duration-700"
                  style={{ height: poured ? `${height}px` : "0px" }}
                />
              </div>
              <p className="mt-1 text-center text-xs font-bold text-foreground">{item.emoji} {item.label}</p>
              <p className="text-xs text-foreground/60">{item.capacity} ml</p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => choose(item.label)}
            className={`min-h-14 rounded-xl border-2 px-2 text-sm font-bold ${
              picked === item.label ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <FeedbackMessage text={feedback} />
    </div>
  );
}

export function MeasurementLab() {
  const toast = useToast();
  const [active, setActive] = useState<LabId>("paperclips");
  const [round, setRound] = useState(0);
  const lab = LABS.find((item) => item.id === active)!;

  function report(message: string) {
    toast.celebrate(message);
    void saveNumberProgress("shapes-measurement", 100).catch(() => {});
  }

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Measurement lab</h2>
          <p className="mt-1 text-sm text-foreground/70">Start with non-standard units, then use centimetres, kilograms and millilitres.</p>
        </div>
        <SpeakButton text={`${lab.name}. ${lab.description}. Let us measure together.`} label="Hear this activity" />
      </div>

      <StaggeredGrid columns={3} gap="sm" className="mt-4">
        {LABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === active}
            onClick={() => {
              setActive(item.id);
              setRound(0);
              speakText(`${item.name}. ${item.description}.`);
            }}
            className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition ${
              item.id === active ? "border-primary bg-primary/10" : "border-card-border bg-background hover:bg-foreground/5"
            }`}
          >
            <span aria-hidden="true" className="text-2xl">{item.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-foreground">{item.name}</span>
              <span className="block text-xs text-foreground/60">{item.description}</span>
            </span>
          </button>
        ))}
      </StaggeredGrid>

      <div className="mt-5 rounded-2xl border border-card-border bg-background p-4 sm:p-5">
        {active === "paperclips" ? <PaperclipLab key={`paperclips-${round}`} onComplete={report} /> : null}
        {active === "estimate" ? <EstimateLab key={`estimate-${round}`} onComplete={report} /> : null}
        {active === "ruler" ? <RulerLab key={`ruler-${round}`} onComplete={report} /> : null}
        {active === "balance" ? <BalanceLab key={`balance-${round}`} onComplete={report} /> : null}
        {active === "capacity" ? <CapacityLab key={`capacity-${round}`} onComplete={report} /> : null}

        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setRound((current) => current + 1);
              speakText("Here is another one. Try again.");
            }}
            className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90"
          >
            Try another one 🔁
          </button>
        </div>
      </div>
    </section>
  );
}
