"use client";

import Link from "next/link";
import { Volume2 } from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { TracingCanvas } from "@/components/child/tracing/TracingCanvas";
import type { TracingCanvasHandle } from "@/components/child/tracing/types";
import { VoicePracticeStep } from "@/components/child/VoicePracticeStep";
import { useAutoSpeak } from "@/hooks/use-auto-speak";
import { isChildSfxMuted, subscribeChildSfx } from "@/lib/child-feedback";
import {
  getLetterClassification,
  LETTER_MASTERY_FLAGS,
  LETTER_MASTERY_STAGES,
  MASTERY_TRACE_PASSING_SCORE,
  type LetterMasteryStage,
} from "@/lib/child/letter-mastery";
import { getLetterStickerExamples, getLetterStickerWord } from "@/lib/child/letter-stickers";

type LetterLesson = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
  ipa: string;
  examples: Array<{
    word: string;
    description: string | null;
    imageUrl: string | null;
    audioUrl: string | null;
  }>;
};

const STAGE_TITLES: Record<LetterMasteryStage, string> = {
  recognition: "Spot the letter",
  trace_uppercase: "Trace the capital letter",
  trace_lowercase: "Trace the small letter",
  write_uppercase: "Write the capital letter",
  write_lowercase: "Write the small letter",
  pronounce: "Say the letter and its sound",
  quiz: "Show what you know",
};

const CATEGORY_LABELS = {
  vowel: "vowel",
  consonant: "consonant",
  "sometimes-vowel": "sometimes a vowel",
} as const;

function LetterFormationDemo({ character }: { character: string }) {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="rounded-2xl border border-primary/25 bg-background p-4 text-center">
      <h3 className="font-bold text-foreground">Watch the letter shape form</h3>
      <p className="mt-1 text-sm text-foreground/65">
        Watch the bright line travel around the letter, then follow the dotted guide.
      </p>
      <svg
        key={replayKey}
        viewBox="0 0 640 320"
        role="img"
        aria-label={`Animated outline demonstration of ${character}`}
        className="mx-auto mt-2 h-44 w-full max-w-md"
      >
        <text
          x="320"
          y="255"
          textAnchor="middle"
          fontSize="250"
          fontWeight="700"
          fill="none"
          stroke="var(--foreground)"
          strokeOpacity="0.35"
          strokeDasharray="5 9"
          strokeWidth="5"
          style={{ fontFamily: "inherit" }}
          aria-hidden="true"
        >
          {character}
        </text>
        <text
          x="320"
          y="255"
          textAnchor="middle"
          fontSize="250"
          fontWeight="700"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="8"
          strokeLinecap="round"
          className="letter-formation-stroke"
          style={{ fontFamily: "inherit" }}
          aria-hidden="true"
        >
          {character}
        </text>
      </svg>
      <button
        type="button"
        onClick={() => setReplayKey((key) => key + 1)}
        className="min-h-10 rounded-full border border-card-border px-4 text-sm font-semibold text-primary hover:bg-foreground/5"
      >
        Replay demonstration
      </button>
    </div>
  );
}

export function LetterMasteryLesson({
  letter,
  initialFlags,
  alphabetComplete,
}: {
  letter: LetterLesson;
  initialFlags: number;
  alphabetComplete: boolean;
}) {
  const [flags, setFlags] = useState(initialFlags);
  const [allLettersComplete, setAllLettersComplete] = useState(alphabetComplete);
  const [started, setStarted] = useState(initialFlags > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [traceScore, setTraceScore] = useState<number | null>(null);
  const [recognitionAnswer, setRecognitionAnswer] = useState("");
  const [quizAnswers, setQuizAnswers] = useState({
    lowercase: "",
    classification: "",
    exampleWord: "",
  });
  const speechMuted = useSyncExternalStore(subscribeChildSfx, isChildSfxMuted, () => false);
  const canvasRef = useRef<TracingCanvasHandle | null>(null);
  const examples = useMemo(
    () => getLetterStickerExamples(letter.uppercase, letter.examples),
    [letter.examples, letter.uppercase],
  );
  const nextStage = LETTER_MASTERY_STAGES.find(
    (stage) => (flags & LETTER_MASTERY_FLAGS[stage]) === 0,
  );
  const completedStages = LETTER_MASTERY_STAGES.filter(
    (stage) => (flags & LETTER_MASTERY_FLAGS[stage]) !== 0,
  ).length;
  const progressPercent = Math.round((completedStages / LETTER_MASTERY_STAGES.length) * 100);
  const classification = getLetterClassification(letter.uppercase);
  const classificationOptions = ["vowel", "consonant", "sometimes-vowel"] as const;
  const distractorLetters = [
    getLetterStickerWord(String.fromCharCode(Math.max(65, letter.uppercase.charCodeAt(0) - 1))),
    getLetterStickerWord(String.fromCharCode(Math.min(90, letter.uppercase.charCodeAt(0) + 1))),
  ];
  const quizExampleOptions = Array.from(new Set([
    examples[0]?.word ?? `${letter.lowercase} word`,
    ...distractorLetters,
  ]));
  const mastered = started && !nextStage;
  const teacherText = !started
    ? `Hello! This is uppercase ${letter.uppercase} and lowercase ${letter.lowercase}. The letter name is ${letter.name}. ${letter.uppercase} is for ${examples[0]?.word ?? letter.name}. Let's learn this letter together.`
    : mastered
      ? `Great work! You mastered ${letter.uppercase} and ${letter.lowercase}.`
      : nextStage === "recognition"
        ? `Find the small letter ${letter.lowercase} that matches capital ${letter.uppercase}. Tap it when you find it.`
        : nextStage === "trace_uppercase"
          ? `This is capital ${letter.uppercase}. Watch the bright outline draw the shape, then trace the dotted letter slowly.`
          : nextStage === "trace_lowercase"
            ? `This is small ${letter.lowercase}. Watch the bright outline draw the shape, then trace the dotted letter slowly.`
            : nextStage === "write_uppercase"
              ? `You have practised tracing capital ${letter.uppercase}. Watch the letter demonstration, then write it from memory.`
              : nextStage === "write_lowercase"
                ? `You have practised tracing small ${letter.lowercase}. Watch the letter demonstration, then write it from memory.`
                : nextStage === "pronounce"
                  ? `The letter name is ${letter.name}. Say the letter name, then say ${examples[0]?.word ?? "a word that starts with this letter"}.`
                  : `Now answer the questions about ${letter.uppercase} and ${letter.lowercase}. You can do it!`;
  useAutoSpeak(teacherText, { enabled: !speechMuted, delay: 700, once: false });

  const stickerGallery = (
    <section className="mt-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-foreground">Sticker words for {letter.uppercase}</h2>
          <p className="text-sm text-foreground/60">Say each word and notice its first sound.</p>
        </div>
        <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-800">
          {examples.length} stickers
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {examples.map((example) => (
          <article key={example.word} className="rounded-2xl border border-card-border bg-card p-3 text-center shadow-sm">
            <span className="block text-3xl" aria-hidden="true">{example.sticker}</span>
            {example.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={example.imageUrl} alt="" className="mx-auto mt-1 size-12 rounded object-cover" />
            ) : null}
            <p className="mt-1 font-bold text-foreground" aria-label={`${letter.uppercase} for ${example.word}`}>
              <span className="text-primary">{example.word.slice(0, 1).toUpperCase()}</span>
              {example.word.slice(1)}
            </p>
            <SpeakButton
              text={example.word}
              audioUrl={example.audioUrl}
              label="Listen"
              className="mt-2 min-h-9 rounded-full px-3"
            />
          </article>
        ))}
      </div>
    </section>
  );

  async function completeStage(stage: LetterMasteryStage, details: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/learning/mastery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ letterId: letter.id, stage, ...details }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        completedFlags?: number;
        alphabetComplete?: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !payload.ok || typeof payload.completedFlags !== "number") {
        setError(payload.error?.message ?? "We could not save this step. Please try again.");
        return false;
      }
      setFlags(payload.completedFlags);
      if (payload.alphabetComplete) setAllLettersComplete(true);
      setFeedback("Great work! This step is saved.");
      setRecognitionAnswer("");
      setQuizAnswers({ lowercase: "", classification: "", exampleWord: "" });
      setTraceScore(null);
      canvasRef.current?.clear();
      return true;
    } catch {
      setError("You need a connection to save this step. Please try again when you are online.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function checkTrace(stage: LetterMasteryStage, character: string) {
    setError(null);
    try {
      const score = await canvasRef.current?.scoreGuide();
      if (score === undefined) {
        setError("Draw on the letter first, then check your tracing.");
        return;
      }
      setTraceScore(score);
      if (score < MASTERY_TRACE_PASSING_SCORE) {
        setFeedback("Keep going! Follow more of the letter shape, then try again.");
        return;
      }
      await completeStage(stage, { score });
    } catch {
      setError(`We could not check the ${character}. Please try drawing it again.`);
    }
  }

  const intro = (
    <>
      <div className="rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-amber-400/10 p-5 text-center sm:p-8">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">Meet this letter</p>
        <div className="mt-3 flex items-center justify-center gap-5">
          <span className="text-7xl font-black text-primary sm:text-8xl">{letter.uppercase}</span>
          <span className="text-7xl font-black text-foreground sm:text-8xl">{letter.lowercase}</span>
        </div>
        <p className="mt-3 text-lg font-bold text-foreground">{letter.name} · sound {letter.ipa}</p>
        <p className="mt-1 text-sm text-foreground/65">
          {letter.uppercase === "Y"
            ? "Y is usually a consonant, but it can sometimes act like a vowel."
            : `This letter is a ${CATEGORY_LABELS[classification]}.`}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <SpeakButton text={letter.name} label="Hear its name" className="mt-0 min-h-11 rounded-full px-4" />
          {examples[0] && (
            <SpeakButton
              text={examples[0].word}
              audioUrl={examples[0].audioUrl}
              label={`Hear ${examples[0].word}`}
              className="mt-0 min-h-11 rounded-full px-4"
            />
          )}
        </div>
      </div>
      {stickerGallery}
      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={() => setStarted(true)}
          className="min-h-12 rounded-full bg-primary px-6 font-bold text-white shadow hover:brightness-110"
        >
          Start my letter lesson
        </button>
      </div>
    </>
  );

  let stepContent = intro;
  if (started && nextStage === "recognition") {
    const options = [letter.lowercase, "a", "m"]
      .filter((value, index, list) => list.indexOf(value) === index)
      .sort((left, right) => left.localeCompare(right));
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">Step 1 · Spot it</p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">
          Which is the small letter that matches {letter.uppercase}?
        </h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={recognitionAnswer === option}
              onClick={() => setRecognitionAnswer(option)}
              className={`min-h-16 min-w-16 rounded-2xl border-2 text-3xl font-black ${
                recognitionAnswer === option
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-card-border bg-background text-foreground"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!recognitionAnswer || busy}
          onClick={() => void completeStage("recognition", { answer: recognitionAnswer })}
          className="mt-5 min-h-12 rounded-full bg-primary px-6 font-bold text-white disabled:opacity-40"
        >
          Check my answer
        </button>
      </section>
    );
  } else if (started && nextStage && ["trace_uppercase", "trace_lowercase", "write_uppercase", "write_lowercase"].includes(nextStage)) {
    const writing = nextStage.startsWith("write");
    const uppercase = nextStage.endsWith("uppercase");
    const character = uppercase ? letter.uppercase : letter.lowercase;
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {LETTER_MASTERY_STAGES.indexOf(nextStage) + 1} of {LETTER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">{STAGE_TITLES[nextStage]}</h2>
        <p className="mt-2 text-sm text-foreground/65">
          {writing
            ? "Write the letter in the writing space. The dotted guide is hidden; check your shape when you are ready."
            : "Follow the dotted letter shape with your finger or mouse, then check your tracing."}
        </p>
        <p className="mt-1 text-xs text-foreground/55">
          This is practice feedback about following the guide, not a handwriting-quality grade.
        </p>
        <div className="mt-5">
          <LetterFormationDemo character={character} />
        </div>
        <div className="mt-5">
          <TracingCanvas
            ref={canvasRef}
            key={`${letter.id}-${nextStage}`}
            guideText={character}
            showGuide={!writing}
            animateGuide={!writing}
            ariaLabel={`${writing ? "Write" : "Trace"} the ${uppercase ? "capital" : "small"} letter ${character}`}
            className="mx-auto max-w-xl"
          />
        </div>
        {traceScore !== null && (
          <p className={`mt-3 text-center text-sm font-bold ${traceScore >= MASTERY_TRACE_PASSING_SCORE ? "text-emerald-700" : "text-amber-700"}`} role="status">
            {traceScore >= MASTERY_TRACE_PASSING_SCORE
              ? `Good job! Your marks followed ${traceScore}% of the guide.`
              : `Your marks followed ${traceScore}% of the guide. Follow more of the shape and try again.`}
          </p>
        )}
        {error && <p className="mt-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => canvasRef.current?.clear()} className="min-h-11 rounded-full border border-card-border px-5 font-semibold text-foreground">
            Try again
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void checkTrace(nextStage, character)}
            className="min-h-11 rounded-full bg-primary px-5 font-bold text-white disabled:opacity-40"
          >
            Check my {writing ? "writing" : "tracing"}
          </button>
        </div>
      </section>
    );
  } else if (started && nextStage === "pronounce") {
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {LETTER_MASTERY_STAGES.indexOf(nextStage) + 1} of {LETTER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">{STAGE_TITLES[nextStage]}</h2>
        <p className="my-3 text-sm text-foreground/65">First say the letter name, then say one sticker word.</p>
        <VoicePracticeStep
          prompts={[
            { label: "Say the letter name", expected: letter.name },
            { label: "Say a word that starts with this letter", expected: examples[0]?.word ?? `${letter.lowercase} word` },
          ]}
          onVerified={(verification) => completeStage("pronounce", verification)}
        />
        {error && <p className="mt-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
      </section>
    );
  } else if (started && nextStage === "quiz") {
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {LETTER_MASTERY_STAGES.indexOf(nextStage) + 1} of {LETTER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">Three quick questions</h2>
        <div className="mt-5 space-y-5">
          <fieldset>
            <legend className="font-semibold text-foreground">1. Which is the small letter?</legend>
            <div className="mt-2 flex gap-2">
              {[letter.lowercase, letter.uppercase, "b"]
                .filter((value, index, list) => list.indexOf(value) === index)
                .map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={quizAnswers.lowercase === option}
                    onClick={() => setQuizAnswers((current) => ({ ...current, lowercase: option }))}
                    className={`min-h-12 min-w-12 rounded-xl border px-3 text-xl font-bold ${quizAnswers.lowercase === option ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
                  >
                    {option}
                  </button>
                ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold text-foreground">2. Is {letter.uppercase} a vowel or a consonant?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {classificationOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={quizAnswers.classification === option}
                  onClick={() => setQuizAnswers((current) => ({ ...current, classification: option }))}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${quizAnswers.classification === option ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
                >
                  {CATEGORY_LABELS[option]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold text-foreground">3. Which sticker word starts with {letter.uppercase}?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {quizExampleOptions.map((word) => (
                <button
                  key={word}
                  type="button"
                  aria-pressed={quizAnswers.exampleWord === word}
                  onClick={() => setQuizAnswers((current) => ({ ...current, exampleWord: word }))}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${quizAnswers.exampleWord === word ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
                >
                  {word}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <button
          type="button"
          disabled={busy || Object.values(quizAnswers).some((answer) => !answer)}
          onClick={() => void completeStage("quiz", { answers: quizAnswers })}
          className="mt-6 min-h-12 rounded-full bg-primary px-6 font-bold text-white disabled:opacity-40"
        >
          Check my answers
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl space-y-5 p-4 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">ABC letter school</p>
          <h1 className="text-3xl font-extrabold text-foreground">
            {letter.uppercase} {letter.lowercase} · {letter.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => speakText(teacherText)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5"
          >
            <Volume2 className="size-4" aria-hidden />
            Hear teacher
          </button>
          <Link href="/child/abc-learning/learn-letters" className="min-h-11 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary">
            All letters
          </Link>
        </div>
      </header>

      {started && !mastered && (
        <div>
          <div className="flex justify-between text-xs font-bold text-foreground/60">
            <span>{STAGE_TITLES[nextStage!]}</span>
            <span>{completedStages} of {LETTER_MASTERY_STAGES.length} steps</span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-label="Letter lesson progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      )}

      {error && nextStage !== "pronounce" && (
        <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm font-semibold text-rose-800" role="alert">{error}</p>
      )}
      {feedback && !error && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm font-semibold text-emerald-800" role="status">{feedback}</p>
      )}

      {mastered ? (
        <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <p className="text-5xl" aria-hidden="true">🌟</p>
          <h2 className="mt-3 text-2xl font-extrabold text-foreground">You mastered {letter.uppercase} {letter.lowercase}!</h2>
          <p className="mt-2 text-sm text-foreground/65">You learned it, traced and wrote both forms, said it aloud and passed your quiz.</p>
          {allLettersComplete && <p className="mt-3 font-bold text-emerald-800">You mastered the whole alphabet! Your Alphabet Master sticker is ready in Rewards.</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/child/abc-learning/learn-letters" className="min-h-11 rounded-full bg-primary px-5 py-3 font-bold text-white">
              Choose my next letter
            </Link>
            <Link href="/child/abc-learning/rewards" className="min-h-11 rounded-full border border-card-border px-5 py-3 font-semibold text-primary">
              See my stickers
            </Link>
          </div>
        </div>
      ) : started ? (
        <div className="space-y-5">
          {stepContent}
          {stickerGallery}
          {busy && <p className="text-center text-sm text-foreground/60" role="status">Saving your progress…</p>}
        </div>
      ) : (
        stepContent
      )}
    </section>
  );
}
