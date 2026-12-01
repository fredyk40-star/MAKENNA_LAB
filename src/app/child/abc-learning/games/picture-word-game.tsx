"use client";

import { useMemo, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  buildUnifiedWordBank,
  type UnifiedGameWord,
} from "@/constants/alphabet-question-bank";
import { playChildFeedback } from "@/lib/child-feedback";

import { type GameLetter } from "./match-game";

export type GameWord = {
  id: string;
  letterId: string;
  word: string;
  imageUrl: string | null;
  audioUrl: string | null;
};

type Props = {
  words: GameWord[];
  letters?: GameLetter[];
};

type PlayStyle = "auto-quiz" | "match-board";

type PictureQuestion = {
  target: UnifiedGameWord;
  choices: UnifiedGameWord[];
};

const BOARD_PAGE_SIZE = 6;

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

function buildAutoQuestions(bank: readonly UnifiedGameWord[]): PictureQuestion[] {
  return shuffle(bank).map((target) => {
    const distractors = shuffle(bank.filter((w) => w.id !== target.id)).slice(0, 3);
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

async function submitPictureProgress(roundWords: UnifiedGameWord[], awardBadge: boolean): Promise<void> {
  const uniqueLetterIds = [...new Set(roundWords.map((w) => w.letterId))].filter(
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
          ...(awardBadge && index === 0 ? { rewardKey: "picture_word_game_completed" } : {}),
        }),
      }),
    ),
  );
}

export function PictureWordGame({ words, letters }: Props) {
  const toast = useToast();
  const effectiveLetters = useMemo(
    () => (letters && letters.length > 0 ? letters : buildFallbackLetters(words)),
    [letters, words],
  );
  const unifiedBank = useMemo(
    () => buildUnifiedWordBank(effectiveLetters, words),
    [effectiveLetters, words],
  );

  const [playStyle, setPlayStyle] = useState<PlayStyle>("auto-quiz");

  // Auto-paginated question-by-question mode (520+ questions)
  const [questions, setQuestions] = useState<PictureQuestion[]>(() => buildAutoQuestions(unifiedBank));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [wrongChoiceIds, setWrongChoiceIds] = useState<Set<string>>(new Set());
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [autoMessage, setAutoMessage] = useState("");

  // Classic 6-pair board mode with auto page advance
  const [boardDeck, setBoardDeck] = useState<UnifiedGameWord[]>(() => shuffle(unifiedBank));
  const [boardPage, setBoardPage] = useState(0);
  const totalBoardPages = Math.max(1, Math.ceil(boardDeck.length / BOARD_PAGE_SIZE));
  const currentBoardSlice = useMemo(
    () => boardDeck.slice(boardPage * BOARD_PAGE_SIZE, (boardPage + 1) * BOARD_PAGE_SIZE),
    [boardDeck, boardPage],
  );
  const [pictureDeck, setPictureDeck] = useState<UnifiedGameWord[]>(() => shuffle(currentBoardSlice));
  const [wordDeck, setWordDeck] = useState<UnifiedGameWord[]>(() => shuffle(currentBoardSlice));
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [selectedPictureId, setSelectedPictureId] = useState<string | null>(null);
  const [boardMessage, setBoardMessage] = useState("");

  function goToQuestion(idx: number) {
    const safe = Math.min(Math.max(0, idx), Math.max(0, questions.length - 1));
    setQuestionIndex(safe);
    setWrongChoiceIds(new Set());
    setAnsweredCorrectly(false);
    setAutoMessage("");
  }

  function resetAutoQuiz() {
    setQuestions(buildAutoQuestions(unifiedBank));
    setQuestionIndex(0);
    setWrongChoiceIds(new Set());
    setAnsweredCorrectly(false);
    setQuizScore(0);
    setAutoMessage("");
  }

  function loadBoardPage(nextPage: number, deck = boardDeck) {
    const safePage = ((nextPage % totalBoardPages) + totalBoardPages) % totalBoardPages;
    const slice = deck.slice(safePage * BOARD_PAGE_SIZE, (safePage + 1) * BOARD_PAGE_SIZE);
    setBoardPage(safePage);
    setPictureDeck(shuffle(slice));
    setWordDeck(shuffle(slice));
    setMatched(new Set());
    setSelectedPictureId(null);
    setBoardMessage("");
  }

  function startNewBoardDeck() {
    const nextDeck = shuffle(unifiedBank);
    setBoardDeck(nextDeck);
    loadBoardPage(0, nextDeck);
  }

  async function handleAutoChoice(choice: UnifiedGameWord) {
    const current = questions[questionIndex];
    if (!current || answeredCorrectly || wrongChoiceIds.has(choice.id)) return;

    if (choice.id !== current.target.id) {
      setWrongChoiceIds((prev) => new Set(prev).add(choice.id));
      setAutoMessage(`Not quite — that word is "${choice.word}". Try again!`);
      speakText("Try again");
      return;
    }

    setAnsweredCorrectly(true);
    playChildFeedback("tap");
    if (wrongChoiceIds.size === 0) {
      setQuizScore((prev) => prev + 1);
    }
    setAutoMessage(`Great job! "${current.target.word}"! Moving to the next question…`);
    playWordClip(current.target);

    if ((questionIndex + 1) % 5 === 0) {
      void submitPictureProgress(
        questions.slice(Math.max(0, questionIndex - 4), questionIndex + 1).map((q) => q.target),
        true,
      ).catch(() => {});
    }

    // Auto-paginate immediately to next question after brief positive feedback
    window.setTimeout(() => {
      if (questionIndex + 1 < questions.length) {
        goToQuestion(questionIndex + 1);
      } else {
        playChildFeedback("celebrate");
        toast.celebrate(`Amazing! You finished all ${questions.length} Picture-Word questions!`);
        resetAutoQuiz();
      }
    }, 950);
  }

  function handlePictureClick(item: UnifiedGameWord) {
    if (matched.has(item.id)) return;
    setSelectedPictureId(item.id);
    setBoardMessage("");
    playWordClip(item);
  }

  async function handleWordClick(item: UnifiedGameWord) {
    if (!selectedPictureId || matched.has(item.id)) return;

    if (selectedPictureId !== item.id) {
      setBoardMessage("Oops, try again.");
      speakText("Try again");
      setSelectedPictureId(null);
      return;
    }

    const next = new Set(matched);
    next.add(item.id);
    setMatched(next);
    setSelectedPictureId(null);
    playChildFeedback("tap");
    playWordClip(item);

    if (next.size === currentBoardSlice.length) {
      setBoardMessage(`Page ${boardPage + 1} complete! Turning to the next page… 🎉`);
      playChildFeedback("celebrate");
      void submitPictureProgress(currentBoardSlice, true).catch(() => {});
      window.setTimeout(() => {
        loadBoardPage(boardPage + 1);
      }, 1100);
    } else {
      setBoardMessage(`Correct! ${item.word} 🎉`);
    }
  }

  if (unifiedBank.length < 4) {
    return (
      <div className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
        No picture words are available yet.
      </div>
    );
  }

  const currentQuestion = questions[questionIndex];
  const progressPercent = Math.round(((questionIndex + 1) / questions.length) * 100);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-card-border bg-card p-3">
        <div>
          <p className="text-sm font-bold text-foreground">
            Picture ↔ Word · {unifiedBank.length} Questions (Auto-Pagination On)
          </p>
          <p className="text-xs text-foreground/65">
            Finish a question and it automatically moves to the next one!
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPlayStyle("auto-quiz")}
            aria-pressed={playStyle === "auto-quiz"}
            className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              playStyle === "auto-quiz"
                ? "bg-primary text-primary-foreground"
                : "border border-card-border bg-background text-foreground"
            }`}
          >
            Auto-Paginated Quiz
          </button>
          <button
            type="button"
            onClick={() => setPlayStyle("match-board")}
            aria-pressed={playStyle === "match-board"}
            className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              playStyle === "match-board"
                ? "bg-primary text-primary-foreground"
                : "border border-card-border bg-background text-foreground"
            }`}
          >
            6-Pair Matching Board
          </button>
        </div>
      </div>

      {playStyle === "auto-quiz" && currentQuestion ? (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-foreground/75">
            <span>
              Question {questionIndex + 1} of {questions.length}
            </span>
            <span>First-try Score: {quizScore} ⭐</span>
          </div>

          <progress
            value={progressPercent}
            max={100}
            aria-label="Picture word progress"
            className="mb-4 h-2 w-full overflow-hidden rounded-full accent-primary"
          />

          <div className="mb-5 flex flex-col items-center rounded-2xl border border-card-border bg-card p-6 text-center shadow">
            {currentQuestion.target.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentQuestion.target.imageUrl}
                alt="Mystery picture"
                className="h-28 w-28 object-contain"
              />
            ) : (
              <span className="text-7xl" aria-hidden="true">
                {currentQuestion.target.emoji}
              </span>
            )}
            <p className="mt-3 text-sm text-foreground/70">{currentQuestion.target.clue}</p>
            <button
              type="button"
              onClick={() => playWordClip(currentQuestion.target)}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground shadow hover:brightness-110"
            >
              <span aria-hidden="true">🔊</span>
              <span>Hear Word</span>
            </button>
          </div>

          {autoMessage && (
            <p role="status" aria-live="polite" className="mb-4 text-center text-base font-semibold text-primary">
              {autoMessage}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {currentQuestion.choices.map((choice) => {
              const isWrong = wrongChoiceIds.has(choice.id);
              const isCorrect = answeredCorrectly && choice.id === currentQuestion.target.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={isWrong || answeredCorrectly}
                  onClick={() => void handleAutoChoice(choice)}
                  className={`min-h-16 rounded-2xl border-2 px-5 py-3 text-xl font-extrabold transition ${
                    isCorrect
                      ? "border-emerald-500 bg-emerald-500/20 text-foreground ring-2 ring-emerald-500"
                      : isWrong
                        ? "border-rose-400/50 bg-rose-500/10 text-foreground/50 opacity-55"
                        : "border-surface-border bg-surface text-foreground hover:border-primary hover:bg-primary/10"
                  }`}
                >
                  {choice.word}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground/70">
            <button
              type="button"
              disabled={questionIndex <= 0}
              onClick={() => goToQuestion(questionIndex - 1)}
              className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 font-bold text-foreground disabled:opacity-40"
            >
              ◀ Previous Question
            </button>
            <button
              type="button"
              onClick={resetAutoQuiz}
              className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 font-bold text-foreground hover:bg-foreground/5"
            >
              🔄 Shuffle All {questions.length}
            </button>
            <button
              type="button"
              disabled={questionIndex + 1 >= questions.length}
              onClick={() => goToQuestion(questionIndex + 1)}
              className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 font-bold text-foreground disabled:opacity-40"
            >
              Skip / Next ▶
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground/70">
              Page {boardPage + 1} of {totalBoardPages} · Tap a picture, then tap its matching word!
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => loadBoardPage(boardPage - 1)}
                className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 text-xs font-bold text-foreground"
              >
                ◀ Prev Page
              </button>
              <button
                type="button"
                onClick={() => loadBoardPage(boardPage + 1)}
                className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 text-xs font-bold text-foreground"
              >
                Next Page ▶
              </button>
              <button
                type="button"
                onClick={startNewBoardDeck}
                className="min-h-10 rounded-lg border border-card-border bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow hover:bg-foreground/5"
              >
                🔄 Shuffle
              </button>
            </div>
          </div>

          {boardMessage && (
            <p role="status" aria-live="polite" className="mb-4 text-center text-base font-semibold text-primary">
              {boardMessage}
            </p>
          )}

          <div className="grid grid-cols-2 gap-6">
            <div className="flex flex-col items-center gap-3">
              <h2 className="text-lg font-semibold text-foreground">Pictures</h2>
              {pictureDeck.map((item) => {
                const isMatched = matched.has(item.id);
                const isSelected = selectedPictureId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePictureClick(item)}
                    disabled={isMatched}
                    aria-label={`Picture clue ${isMatched ? item.word : item.clue}`}
                    aria-pressed={isSelected}
                    className={`flex h-24 w-32 flex-col items-center justify-center rounded-xl border-2 p-2 shadow transition ${
                      isMatched
                        ? "border-emerald-500 bg-emerald-500/15 opacity-55"
                        : isSelected
                          ? "scale-105 border-primary bg-primary/15 ring-2 ring-primary"
                          : "border-surface-border bg-surface text-foreground hover:border-primary"
                    }`}
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={isMatched ? item.word : "Mystery picture"}
                        className="h-14 w-14 object-contain"
                      />
                    ) : (
                      <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                    )}
                    <span className="mt-1 text-[11px] font-medium text-foreground/65">🔊 Tap</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-3">
              <h2 className="text-lg font-semibold text-foreground">Words</h2>
              {wordDeck.map((item) => {
                const isMatched = matched.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleWordClick(item)}
                    disabled={isMatched}
                    className={`flex h-24 w-40 items-center justify-center rounded-xl border-2 px-4 py-2 text-lg font-extrabold shadow transition ${
                      isMatched
                        ? "border-emerald-500 bg-emerald-500/15 text-foreground opacity-55"
                        : selectedPictureId
                          ? "border-surface-border bg-surface text-foreground hover:border-primary"
                          : "border-surface-border bg-surface text-foreground hover:bg-foreground/5"
                    }`}
                  >
                    {item.word}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
