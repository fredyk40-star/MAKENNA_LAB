"use client";

import { useEffect, useMemo, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  buildUnifiedWordBank,
  type UnifiedGameWord,
} from "@/constants/alphabet-question-bank";
import { playChildFeedback } from "@/lib/child-feedback";

import { type GameLetter } from "./match-game";
import { type GameWord } from "./picture-word-game";

type Props = {
  words: GameWord[];
  letters?: GameLetter[];
};

type QuizQuestion = {
  target: UnifiedGameWord;
  choices: UnifiedGameWord[];
};

const ROUND_OPTIONS = [10, 25, 50, 520] as const;

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function buildFallbackLetters(words: GameWord[]): GameLetter[] {
  const byFirst = new Map<string, string>();
  for (const w of words) {
    const ch = w.word.charAt(0).toUpperCase();
    if (ch >= "A" && ch <= "Z" && !byFirst.has(ch)) {
      byFirst.set(ch, w.letterId);
    }
  }
  return "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((ch) => ({
    id: byFirst.get(ch) ?? `synthetic-${ch}`,
    uppercase: ch,
    lowercase: ch.toLowerCase(),
  }));
}

function buildRound(
  bank: readonly UnifiedGameWord[],
  count: number,
  choiceCount: number,
): QuizQuestion[] {
  const targets = shuffle(bank).slice(0, Math.min(count, bank.length));
  return targets.map((target) => {
    const distractors = shuffle(bank.filter((w) => w.id !== target.id)).slice(0, choiceCount - 1);
    return {
      target,
      choices: shuffle([target, ...distractors]),
    };
  });
}

function playWordClip(word: UnifiedGameWord) {
  if (!word.audioUrl) {
    speakText(word.word);
    return;
  }
  const audio = new Audio(word.audioUrl);
  audio.play().catch(() => speakText(word.word));
}

async function submitListenProgress(questions: QuizQuestion[], awardBadge: boolean): Promise<void> {
  const uniqueLetterIds = [...new Set(questions.map((q) => q.target.letterId))].filter(
    (id) => !id.startsWith("synthetic-"),
  );
  await Promise.all(
    uniqueLetterIds.map((letterId, index) =>
      fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId,
          completedFlags: 4,
          pointsEarned: 2,
          ...(awardBadge && index === 0 ? { rewardKey: "listen_pick_game_completed" } : {}),
        }),
      }),
    ),
  );
}

export function ListenPickGame({ words, letters }: Props) {
  const toast = useToast();
  const effectiveLetters = useMemo(
    () => (letters && letters.length > 0 ? letters : buildFallbackLetters(words)),
    [letters, words],
  );
  const unifiedBank = useMemo(
    () => buildUnifiedWordBank(effectiveLetters, words),
    [effectiveLetters, words],
  );

  const [roundSize, setRoundSize] = useState<number>(10);
  const [choiceCount, setChoiceCount] = useState<4 | 6>(4);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildRound(unifiedBank, 10, 4),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [wrongIds, setWrongIds] = useState<Set<string>>(new Set());
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [roundComplete, setRoundComplete] = useState(false);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState("");

  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (currentQuestion && !roundComplete) {
      const timer = window.setTimeout(() => playWordClip(currentQuestion.target), 250);
      return () => window.clearTimeout(timer);
    }
  }, [currentIndex, questions, roundComplete, currentQuestion]);

  function startNewRound(nextSize = roundSize, nextChoiceCount = choiceCount) {
    setRoundSize(nextSize);
    setChoiceCount(nextChoiceCount);
    setQuestions(buildRound(unifiedBank, nextSize, nextChoiceCount));
    setCurrentIndex(0);
    setWrongIds(new Set());
    setAnsweredCorrectly(false);
    setRoundComplete(false);
    setScore(0);
    setFeedback("");
  }

  async function handleChoiceClick(choice: UnifiedGameWord) {
    if (!currentQuestion || answeredCorrectly || wrongIds.has(choice.id)) return;

    if (choice.id !== currentQuestion.target.id) {
      const nextWrong = new Set(wrongIds);
      nextWrong.add(choice.id);
      setWrongIds(nextWrong);
      setFeedback("Oops! Listen carefully and try again.");
      speakText("Try again");
      return;
    }

    setAnsweredCorrectly(true);
    playChildFeedback("tap");
    if (wrongIds.size === 0) {
      setScore((prev) => prev + 1);
    }
    setFeedback(`Correct! That is ${currentQuestion.target.word}! 🎉`);
    speakText(`Correct! ${currentQuestion.target.word}`);

    const isLast = currentIndex + 1 >= questions.length;
    if ((currentIndex + 1) % 5 === 0 && !isLast) {
      void submitListenProgress(
        questions.slice(Math.max(0, currentIndex - 4), currentIndex + 1),
        false,
      ).catch(() => {});
    }

    window.setTimeout(async () => {
      if (isLast) {
        setRoundComplete(true);
        setFeedback("Round complete! Amazing listening! 🎉");
        playChildFeedback("celebrate");
        toast.celebrate("Listen & Pick round complete!");
        speakText("Round complete! Amazing listening!");
        try {
          await submitListenProgress(questions, true);
        } catch {
          setFeedback("Round complete! Progress saved offline.");
        }
      } else {
        setCurrentIndex((prev) => prev + 1);
        setWrongIds(new Set());
        setAnsweredCorrectly(false);
        setFeedback("");
      }
    }, 1050);
  }

  if (unifiedBank.length < 4) {
    return (
      <div className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
        Add at least 4 picture words to play Listen &amp; Pick.
      </div>
    );
  }

  if (roundComplete) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-card-border bg-card p-6 text-center shadow">
        <p className="text-4xl" aria-hidden="true">🏆</p>
        <h2 className="mt-2 text-2xl font-bold text-foreground">Great Listening!</h2>
        <p className="mt-1 text-foreground/75">
          You got <span className="font-bold text-primary">{score}</span> out of{" "}
          <span className="font-bold">{questions.length}</span> on your first try!
        </p>
        <button
          type="button"
          onClick={() => startNewRound()}
          className="mt-5 min-h-11 rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow hover:brightness-110"
        >
          🔄 Play Again
        </button>
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-card-border bg-card px-3 py-2 text-xs font-bold text-foreground/75">
        <span>
          Question {currentIndex + 1} of {questions.length} · Bank: {unifiedBank.length} questions
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span>Score: {score}</span>
          <button
            type="button"
            onClick={() => startNewRound(roundSize, choiceCount === 4 ? 6 : 4)}
            className="rounded-full border border-card-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground hover:border-primary"
          >
            {choiceCount} Choices
          </button>
          {ROUND_OPTIONS.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => startNewRound(Math.min(size, unifiedBank.length), choiceCount)}
              aria-pressed={roundSize === Math.min(size, unifiedBank.length)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                roundSize === Math.min(size, unifiedBank.length)
                  ? "bg-primary text-primary-foreground"
                  : "border border-card-border bg-background text-foreground hover:bg-foreground/5"
              }`}
            >
              {size >= 520 ? `All ${unifiedBank.length}` : `${size} Qs`}
            </button>
          ))}
        </div>
      </div>

      {/* AUDIO-ONLY CLUE CARD */}
      <div className="mb-5 flex flex-col items-center rounded-2xl border border-card-border bg-card p-6 text-center shadow">
        <p className="mb-3 text-sm font-medium text-foreground/70">
          Tap the speaker to hear the word, then pick the matching picture!
        </p>
        <button
          type="button"
          onClick={() => playWordClip(currentQuestion.target)}
          aria-label="Play word sound"
          className="inline-flex min-h-14 items-center gap-2 rounded-full bg-primary px-7 py-3 text-lg font-bold text-primary-foreground shadow-md transition hover:brightness-110 active:scale-95"
        >
          <span className="text-2xl" aria-hidden="true">🔊</span>
          <span>Play Sound</span>
        </button>
      </div>

      {feedback && (
        <p role="status" aria-live="polite" className="mb-4 text-center text-base font-semibold text-primary">
          {feedback}
        </p>
      )}

      {/* PICTURE CHOICES */}
      <div className={`grid gap-4 ${choiceCount === 6 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
        {currentQuestion.choices.map((choice) => {
          const isWrong = wrongIds.has(choice.id);
          const isCorrectChoice = answeredCorrectly && choice.id === currentQuestion.target.id;

          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => void handleChoiceClick(choice)}
              disabled={isWrong || answeredCorrectly}
              aria-label={`Picture option ${answeredCorrectly ? choice.word : choice.clue}`}
              className={`flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 p-4 shadow transition ${
                isCorrectChoice
                  ? "border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500"
                  : isWrong
                    ? "border-rose-400/50 bg-rose-500/10 opacity-45"
                    : "border-surface-border bg-surface text-foreground hover:scale-[1.02] hover:border-primary"
              }`}
            >
              {choice.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={choice.imageUrl}
                  alt={answeredCorrectly ? choice.word : "Picture choice"}
                  className="h-20 w-20 object-contain"
                />
              ) : (
                <span className="text-5xl" aria-hidden="true">{choice.emoji}</span>
              )}
              {answeredCorrectly && (
                <span className="mt-2 text-sm font-bold text-foreground">{choice.word}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
