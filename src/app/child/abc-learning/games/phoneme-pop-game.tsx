"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MouthAnimation } from "@/components/child/MouthAnimation";
import { speakText } from "@/components/child/SpeakButton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  PHONEME_POP_QUESTIONS,
  TOTAL_PHONEME_POP_QUESTIONS,
  type PhonemePopQuestion,
  type PhonemeQuestionKind,
} from "@/constants/phoneme-pop-bank";
import { playChildFeedback } from "@/lib/child-feedback";

import type { GameLetter } from "./match-game";

type Props = {
  letters: GameLetter[];
};

type Bubble = {
  id: number;
  label: string;
  isAnswer: boolean;
  color: string;
  left: number;
  top: number;
  speed: number;
};

type GameState = "ready" | "playing" | "complete";
type PlayMode = "timed" | "mastery";

const GAME_SECONDS = 60;
const STARTING_LIVES = 5;
const CHAMPION_SCORE = 50;
const BUBBLE_TINTS = ["#FDE68A", "#FDBA74", "#A7F3D0", "#BFDBFE", "#C4B5FD", "#FBCFE8"] as const;

const KIND_FILTERS: ReadonlyArray<"All" | PhonemeQuestionKind> = [
  "All",
  "Beginning Sound",
  "Initial Blend",
  "Ending Sound",
  "Middle Vowel",
  "IPA Sound Match",
  "Rhyme Family",
];

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

async function submitProgress(letters: GameLetter[], earnedChampion: boolean): Promise<void> {
  if (letters.length === 0) return;
  const responses = await Promise.all(
    letters.map((letter, index) =>
      fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId: letter.id,
          completedFlags: 4,
          pointsEarned: 2,
          ...(earnedChampion && index === 0 ? { rewardKey: "phoneme_pop_champion" } : {}),
        }),
      }),
    ),
  );

  if (responses.some((response) => !response.ok)) {
    throw new Error("Could not save Phoneme Pop progress.");
  }
}

export function PhonemePopGame({ letters }: Props) {
  const toast = useToast();
  const arenaRef = useRef<HTMLDivElement>(null);
  const nextBubbleId = useRef(0);

  const [playMode, setPlayMode] = useState<PlayMode>("timed");
  const [kindFilter, setKindFilter] = useState<"All" | PhonemeQuestionKind>("All");
  const [gameState, setGameState] = useState<GameState>("ready");

  const filteredPool = useMemo(
    () =>
      kindFilter === "All"
        ? PHONEME_POP_QUESTIONS
        : PHONEME_POP_QUESTIONS.filter((q) => q.kind === kindFilter),
    [kindFilter],
  );

  const [deck, setDeck] = useState<PhonemePopQuestion[]>(() => [...PHONEME_POP_QUESTIONS]);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(STARTING_LIVES);
  const [secondsLeft, setSecondsLeft] = useState(GAME_SECONDS);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [message, setMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const target = deck[questionIdx] ?? filteredPool[0] ?? PHONEME_POP_QUESTIONS[0]!;

  const startGame = useCallback(
    (nextMode: PlayMode = playMode, nextFilter: "All" | PhonemeQuestionKind = kindFilter) => {
      const basePool =
        nextFilter === "All"
          ? PHONEME_POP_QUESTIONS
          : PHONEME_POP_QUESTIONS.filter((q) => q.kind === nextFilter);
      const shuffledDeck = shuffle(basePool);
      nextBubbleId.current = 0;
      setPlayMode(nextMode);
      setKindFilter(nextFilter);
      setDeck(shuffledDeck);
      setQuestionIdx(0);
      setBubbles([]);
      setScore(0);
      setCombo(0);
      setLives(STARTING_LIVES);
      setSecondsLeft(GAME_SECONDS);
      setAnsweredCount(0);
      setMessage("");
      setSaveMessage("");
      setGameState("playing");
    },
    [kindFilter, playMode],
  );

  const addBubble = useCallback(() => {
    const isTarget = Math.random() < 0.4;
    const distractor =
      target.distractors[Math.floor(Math.random() * target.distractors.length)] ?? target.answerText;
    const label = isTarget ? target.answerText : distractor;
    const arenaHeight = arenaRef.current?.clientHeight ?? 360;
    const id = nextBubbleId.current++;
    const bubble: Bubble = {
      id,
      label,
      isAnswer: label === target.answerText,
      color: isTarget ? target.color : BUBBLE_TINTS[id % BUBBLE_TINTS.length]!,
      left: 8 + Math.random() * 82,
      top: arenaHeight - 70,
      speed: 1.4 + Math.random() * 1.6,
    };
    setBubbles((current) => [...current.slice(-14), bubble]);
  }, [target]);

  const advanceQuestion = useCallback(() => {
    setBubbles([]);
    setQuestionIdx((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
  }, [deck.length]);

  const handleCorrectAnswer = useCallback(
    (spokenLabel: string) => {
      const nextCombo = combo + 1;
      const points = 10 + Math.min(combo * 2, 10);
      setCombo(nextCombo);
      setScore((current) => current + points);
      setAnsweredCount((c) => c + 1);
      setMessage(`Great sound! +${points} points 🎉`);
      playChildFeedback("tap");
      speakText(spokenLabel);
      advanceQuestion();
    },
    [advanceQuestion, combo],
  );

  const popBubble = useCallback(
    (bubble: Bubble) => {
      if (gameState !== "playing") return;
      setBubbles((current) => current.filter((item) => item.id !== bubble.id));

      if (bubble.isAnswer) {
        handleCorrectAnswer(bubble.label);
        return;
      }

      setCombo(0);
      if (playMode === "timed") {
        setLives((current) => Math.max(0, current - 1));
        if (lives <= 1) {
          setGameState("complete");
          return;
        }
      }
      setMessage(`Not "${bubble.label}". ${target.prompt}`);
    },
    [gameState, handleCorrectAnswer, lives, playMode, target.prompt],
  );

  // Mastery choice options for non-timed Question-by-Question mode
  const masteryChoices = useMemo(() => {
    const items = [target.answerText, ...target.distractors.slice(0, 3)];
    // Deterministic rotation by questionIdx so no Math.random() during render
    const shift = questionIdx % items.length;
    return [...items.slice(shift), ...items.slice(0, shift)];
  }, [questionIdx, target]);

  useEffect(() => {
    if (gameState !== "playing" || playMode !== "timed") return;

    const intervalId = window.setInterval(() => {
      setBubbles((current) =>
        current
          .map((bubble) => ({ ...bubble, top: bubble.top - bubble.speed }))
          .filter((bubble) => bubble.top > -70),
      );
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [gameState, playMode]);

  useEffect(() => {
    if (gameState !== "playing" || playMode !== "timed") return;

    const intervalId = window.setInterval(addBubble, 820);
    return () => window.clearInterval(intervalId);
  }, [addBubble, gameState, playMode]);

  useEffect(() => {
    if (gameState !== "playing" || playMode !== "timed") return;

    const timeoutId = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        setGameState("complete");
      } else {
        setSecondsLeft((current) => current - 1);
      }
    }, 1000);

    return () => window.clearTimeout(timeoutId);
  }, [gameState, playMode, secondsLeft]);

  useEffect(() => {
    if (gameState !== "complete" || letters.length === 0) return;

    let active = true;
    void submitProgress(letters, score >= CHAMPION_SCORE)
      .then(() => {
        if (active) {
          setSaveMessage("Your progress has been saved.");
          if (score >= CHAMPION_SCORE) {
            playChildFeedback("celebrate");
            toast.celebrate("Phoneme Pop Champion badge earned!");
          }
        }
      })
      .catch(() => {
        if (active) setSaveMessage("Your game ended, and progress is saved locally.");
      });

    return () => {
      active = false;
    };
  }, [gameState, letters, score, toast]);

  return (
    <section className="mx-auto max-w-3xl p-2 sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            Phoneme Pop · {TOTAL_PHONEME_POP_QUESTIONS}+ Questions
          </h1>
          <p className="text-sm text-foreground/70">
            Practise beginning sounds, blends, ending sounds, middle vowels, IPA matches, and rhymes!
          </p>
        </div>
        {gameState === "playing" && (
          <div className="flex flex-wrap gap-3 text-sm font-bold text-foreground" aria-label="Game status">
            {playMode === "timed" && <span>⏱️ {secondsLeft}s</span>}
            <span>⭐ {score}</span>
            <span>Q {questionIdx + 1}/{deck.length}</span>
            {playMode === "timed" && <span aria-label={`${lives} lives left`}>❤️ {lives}</span>}
          </div>
        )}
      </div>

      {/* Mode & Question Type Filter */}
      <div className="mb-4 space-y-2 rounded-2xl border border-card-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => startGame("timed", kindFilter)}
              aria-pressed={playMode === "timed"}
              className={`min-h-10 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                playMode === "timed"
                  ? "bg-primary text-primary-foreground"
                  : "border border-surface-border bg-surface text-foreground"
              }`}
            >
              🎈 Timed Bubble Pop
            </button>
            <button
              type="button"
              onClick={() => startGame("mastery", kindFilter)}
              aria-pressed={playMode === "mastery"}
              className={`min-h-10 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                playMode === "mastery"
                  ? "bg-primary text-primary-foreground"
                  : "border border-surface-border bg-surface text-foreground"
              }`}
            >
              🎯 Endless 580+ Quiz
            </button>
          </div>
          {gameState === "playing" && playMode === "mastery" && (
            <button
              type="button"
              onClick={() => setGameState("complete")}
              className="min-h-9 rounded-lg border border-surface-border bg-surface px-3 py-1 text-xs font-bold text-foreground"
            >
              Finish &amp; Save
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Question categories">
          {KIND_FILTERS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => startGame(playMode, kind)}
              aria-pressed={kindFilter === kind}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                kindFilter === kind
                  ? "bg-primary text-primary-foreground"
                  : "border border-card-border bg-background text-foreground/80 hover:bg-foreground/5"
              }`}
            >
              {kind}
            </button>
          ))}
        </div>
      </div>

      {gameState === "ready" ? (
        <div className="rounded-2xl border border-card-border bg-card p-6 text-center shadow">
          <p className="mb-2 text-lg font-bold text-foreground">
            {filteredPool.length} distinct phonics challenges ready!
          </p>
          <p className="mb-4 text-sm text-foreground/70">
            Choose Timed Bubble Pop (60s, 5 lives) or Endless Quiz to explore all {TOTAL_PHONEME_POP_QUESTIONS} questions.
          </p>
          <button
            type="button"
            onClick={() => startGame(playMode, kindFilter)}
            className="min-h-12 rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground shadow hover:brightness-110"
          >
            Start Phoneme Pop
          </button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-card-border bg-card p-4 shadow">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                {target.kind} · Question #{questionIdx + 1}
              </p>
              <p className="mt-1 text-lg font-extrabold text-foreground">{target.prompt}</p>
              <p className="mt-1 text-3xl font-black text-primary">{target.targetDisplay}</p>
              <p className="text-sm font-semibold text-foreground/75">
                {target.ipa} · {target.exampleHint}
              </p>
            </div>
            <MouthAnimation mouthShape={target.mouthShape} phonemeLabel={target.ipa} />
            <button
              type="button"
              onClick={() => speakText(target.spokenPrompt)}
              className="min-h-11 rounded-full border border-surface-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-foreground/5"
              aria-label={`Hear prompt for ${target.ipa}`}
            >
              🔊 Hear clue
            </button>
          </div>

          {playMode === "timed" ? (
            <div
              ref={arenaRef}
              role="group"
              aria-label="Phoneme bubble game area"
              className="relative h-[360px] overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-gradient-to-b from-sky-100 to-indigo-200 dark:from-slate-900 dark:to-indigo-950"
            >
              {bubbles.map((bubble) => (
                <button
                  key={bubble.id}
                  type="button"
                  onClick={() => popBubble(bubble)}
                  disabled={gameState !== "playing"}
                  aria-label={`Sound bubble ${bubble.label}`}
                  className="absolute flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-2 border-slate-900/20 text-lg font-black text-slate-950 shadow-lg transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  style={{
                    left: `${bubble.left}%`,
                    top: `${bubble.top}px`,
                    backgroundColor: bubble.color,
                  }}
                >
                  {bubble.label}
                </button>
              ))}
              {gameState === "complete" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/95 p-6 text-center text-foreground">
                  <h2 className="text-2xl font-bold text-primary">
                    {score >= CHAMPION_SCORE ? "Phoneme Pop Champion!" : "Great practice!"}
                  </h2>
                  <p className="mt-2 text-lg">
                    You scored {score} points across {answeredCount} questions!
                  </p>
                  {score >= CHAMPION_SCORE && (
                    <p className="mt-1 text-sm text-foreground/70">
                      You earned the Phoneme Pop Champion badge.
                    </p>
                  )}
                  {saveMessage && (
                    <p className="mt-2 text-sm text-foreground/70" role="status">
                      {saveMessage}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => startGame(playMode, kindFilter)}
                    className="mt-4 min-h-11 rounded-xl bg-primary px-5 py-2 font-semibold text-primary-foreground hover:brightness-110"
                  >
                    Play again
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-card-border bg-card p-5 shadow">
              {gameState === "complete" ? (
                <div className="py-6 text-center text-foreground">
                  <h2 className="text-2xl font-bold text-primary">Session Complete! 🎉</h2>
                  <p className="mt-2 text-lg">
                    You answered {answeredCount} questions and earned {score} points!
                  </p>
                  {saveMessage && <p className="mt-2 text-sm text-foreground/70">{saveMessage}</p>}
                  <button
                    type="button"
                    onClick={() => startGame("mastery", kindFilter)}
                    className="mt-4 min-h-11 rounded-xl bg-primary px-5 py-2 font-semibold text-primary-foreground"
                  >
                    Play again
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {masteryChoices.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => {
                        if (choice === target.answerText) {
                          handleCorrectAnswer(choice);
                        } else {
                          setCombo(0);
                          setMessage(`Not "${choice}". Try again!`);
                          speakText("Try again");
                        }
                      }}
                      className="min-h-20 rounded-2xl border-2 border-surface-border bg-surface px-4 py-3 text-2xl font-black text-foreground shadow-sm transition hover:border-primary hover:bg-primary/10"
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="mt-2 min-h-6 text-center font-medium text-primary" aria-live="polite">
            {message}
          </p>
          <p className="text-center text-sm text-foreground/65">
            Combo: {combo} · Answered: {answeredCount} · Pool: {filteredPool.length} questions
          </p>
        </>
      )}
    </section>
  );
}
