"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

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
  letters: GameLetter[];
  words: GameWord[];
};

type BeginningQuestion = {
  letter: GameLetter;
  targetWord: UnifiedGameWord;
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

function buildRound(
  letters: GameLetter[],
  bank: readonly UnifiedGameWord[],
  count: number,
): BeginningQuestion[] {
  const letterMap = new Map(letters.map((l) => [l.id, l]));
  const eligibleWords = bank.filter((w) => letterMap.has(w.letterId));
  if (eligibleWords.length < 4) return [];

  const shuffledWords = shuffle(eligibleWords);
  const pickedTargets = shuffledWords.slice(0, Math.min(count, shuffledWords.length));

  return pickedTargets.map((targetWord) => {
    const letter = letterMap.get(targetWord.letterId)!;
    const otherLetterWords = eligibleWords.filter((w) => w.uppercase !== targetWord.uppercase);
    const distractors: UnifiedGameWord[] = [];
    const usedLetters = new Set<string>([targetWord.uppercase]);

    for (const candidate of shuffle(otherLetterWords)) {
      if (!usedLetters.has(candidate.uppercase)) {
        usedLetters.add(candidate.uppercase);
        distractors.push(candidate);
      }
      if (distractors.length >= 3) break;
    }

    return {
      letter,
      targetWord,
      choices: shuffle([targetWord, ...distractors]),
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

async function submitBeginningSoundProgress(
  letterIds: string[],
  awardBadge: boolean,
): Promise<void> {
  const uniqueIds = [...new Set(letterIds)].filter((id) => !id.startsWith("synthetic-"));
  await Promise.all(
    uniqueIds.map((letterId, index) =>
      fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId,
          completedFlags: 4,
          pointsEarned: 2,
          ...(awardBadge && index === 0 ? { rewardKey: "beginning_sound_game_completed" } : {}),
        }),
      }),
    ),
  );
}

export function BeginningSoundGame({ letters, words }: Props) {
  const toast = useToast();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const unifiedBank = useMemo(() => buildUnifiedWordBank(letters, words), [letters, words]);
  const initialQuestions = useMemo(
    () => (mounted ? buildRound(letters, unifiedBank, 10) : []),
    [letters, mounted, unifiedBank],
  );

  const [roundSize, setRoundSize] = useState<number>(10);
  const [questionsOverride, setQuestions] = useState<BeginningQuestion[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [wrongIds, setWrongIds] = useState<Set<string>>(new Set());
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [roundComplete, setRoundComplete] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState("");

  const questions = questionsOverride ?? initialQuestions;
  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (currentQuestion && !roundComplete) {
      const timer = window.setTimeout(() => {
        speakText(`Which picture starts with the letter ${currentQuestion.letter.uppercase}?`);
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [currentIndex, questions, roundComplete, currentQuestion]);

  function startNewRound(nextSize = roundSize) {
    setRoundSize(nextSize);
    setQuestions(buildRound(letters, unifiedBank, nextSize));
    setCurrentIndex(0);
    setWrongIds(new Set());
    setAnsweredCorrectly(false);
    setRoundComplete(false);
    setScore(0);
    setStreak(0);
    setFeedback("");
  }

  async function handleChoiceClick(choice: UnifiedGameWord) {
    if (!currentQuestion || answeredCorrectly || wrongIds.has(choice.id)) return;

    if (choice.id !== currentQuestion.targetWord.id) {
      const nextWrong = new Set(wrongIds);
      nextWrong.add(choice.id);
      setWrongIds(nextWrong);
      setStreak(0);
      setFeedback(
        `Not quite! ${choice.word} starts with ${choice.word.charAt(0).toUpperCase()}. Try again!`,
      );
      speakText(`Try again. Find the picture that starts with ${currentQuestion.letter.uppercase}.`);
      return;
    }

    setAnsweredCorrectly(true);
    playChildFeedback("tap");
    if (wrongIds.size === 0) {
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
    }
    setFeedback(
      `Yes! ${currentQuestion.targetWord.word} starts with ${currentQuestion.letter.uppercase}! 🎉`,
    );
    playWordClip(currentQuestion.targetWord);

    const isLast = currentIndex + 1 >= questions.length;
    const isCheckpoint = (currentIndex + 1) % 5 === 0;

    if (isCheckpoint && !isLast) {
      const recentLetterIds = questions
        .slice(Math.max(0, currentIndex - 4), currentIndex + 1)
        .map((q) => q.letter.id);
      void submitBeginningSoundProgress(recentLetterIds, false).catch(() => {});
    }

    window.setTimeout(async () => {
      if (isLast) {
        setRoundComplete(true);
        setFeedback("Round complete! You know your beginning sounds! 🎉");
        playChildFeedback("celebrate");
        toast.celebrate("Beginning Sounds round complete!");
        speakText("Round complete! You know your beginning sounds!");
        try {
          await submitBeginningSoundProgress(
            questions.map((q) => q.letter.id),
            true,
          );
        } catch {
          setFeedback("Round complete! Progress saved offline.");
        }
      } else {
        setCurrentIndex((prev) => prev + 1);
        setWrongIds(new Set());
        setAnsweredCorrectly(false);
        setFeedback("");
      }
    }, 1150);
  }

  if (!mounted) {
    return (
      <div role="status" className="rounded border border-card-border bg-card p-4 text-foreground/70 shadow">
        Preparing Beginning Sound Quiz…
      </div>
    );
  }

  if (questions.length === 0 || (questions[0]?.choices.length ?? 0) < 4) {
    return (
      <div className="rounded border border-card-border bg-card p-4 text-foreground/70 shadow">
        Add letters in the database to play Beginning Sound Quiz.
      </div>
    );
  }

  if (roundComplete) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-card-border bg-card p-6 text-center shadow">
        <p className="text-4xl" aria-hidden="true">🌟</p>
        <h2 className="mt-2 text-2xl font-bold text-foreground">Phonics Star!</h2>
        <p className="mt-1 text-foreground/75">
          You matched <span className="font-bold text-primary">{score}</span> out of{" "}
          <span className="font-bold">{questions.length}</span> beginning sounds on your first try!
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
          <span>· Streak: {streak} 🔥</span>
          {ROUND_OPTIONS.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => startNewRound(Math.min(size, unifiedBank.length))}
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

      {/* LETTER PROMPT CARD */}
      <div className="mb-5 flex flex-col items-center rounded-2xl border border-card-border bg-card p-6 text-center shadow">
        <p className="text-sm font-medium text-foreground/70">
          Which picture starts with the letter:
        </p>
        <div className="my-3 flex h-24 w-32 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-5xl font-extrabold text-primary">
          {currentQuestion.letter.uppercase} {currentQuestion.letter.lowercase}
        </div>
        <button
          type="button"
          onClick={() =>
            speakText(`Which picture starts with the letter ${currentQuestion.letter.uppercase}?`)
          }
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-surface-border bg-surface px-4 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-foreground/5"
        >
          <span aria-hidden="true">🔊</span>
          <span>Hear Question</span>
        </button>
      </div>

      {feedback && (
        <p role="status" aria-live="polite" className="mb-4 text-center text-base font-semibold text-primary">
          {feedback}
        </p>
      )}

      {/* 4 PICTURE CHOICES */}
      <div className="grid grid-cols-2 gap-4">
        {currentQuestion.choices.map((choice) => {
          const isWrong = wrongIds.has(choice.id);
          const isCorrectChoice = answeredCorrectly && choice.id === currentQuestion.targetWord.id;

          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => void handleChoiceClick(choice)}
              disabled={isWrong || answeredCorrectly}
              aria-label={`Picture option ${answeredCorrectly || isWrong ? choice.word : choice.clue}`}
              className={`flex min-h-36 flex-col items-center justify-center rounded-2xl border-2 p-4 shadow transition ${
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
                  alt={answeredCorrectly || isWrong ? choice.word : "Picture choice"}
                  className="h-20 w-20 object-contain"
                />
              ) : (
                <span className="text-5xl" aria-hidden="true">
                  {choice.emoji}
                </span>
              )}
              {(answeredCorrectly || isWrong) && (
                <span className="mt-2 text-sm font-bold text-foreground">
                  <span className="text-primary underline">{choice.word.charAt(0)}</span>
                  {choice.word.slice(1)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
