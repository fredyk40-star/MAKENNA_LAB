"use client";

import { useMemo, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { useToast } from "@/components/ui/ToastProvider";
import { playChildFeedback } from "@/lib/child-feedback";

export type GameLetter = {
  id: string;
  uppercase: string;
  lowercase: string;
};

type Props = {
  letters: GameLetter[];
  upperDeck: GameLetter[];
  lowerDeck: GameLetter[];
};

const PAGE_SIZE = 6;

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

async function submitProgress(letters: GameLetter[], awardBadge: boolean): Promise<void> {
  await Promise.all(
    letters.map((letter, index) =>
      fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId: letter.id,
          completedFlags: 4,
          pointsEarned: 2,
          ...(awardBadge && index === 0 ? { rewardKey: "match_game_completed" } : {}),
        }),
      }),
    ),
  );
}

export function MatchGame({ letters, upperDeck, lowerDeck }: Props) {
  const toast = useToast();
  const [paginatedMode, setPaginatedMode] = useState(true);
  const [page, setPage] = useState(0);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [selectedUpper, setSelectedUpper] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const totalPages = Math.max(1, Math.ceil(letters.length / PAGE_SIZE));

  const { activeLetters, visibleUpper, visibleLower } = useMemo(() => {
    if (!paginatedMode) {
      return {
        activeLetters: letters,
        visibleUpper: upperDeck,
        visibleLower: lowerDeck,
      };
    }
    const safePage = ((page % totalPages) + totalPages) % totalPages;
    const chunk = letters.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
    const chunkIds = new Set(chunk.map((l) => l.id));
    return {
      activeLetters: chunk,
      visibleUpper: upperDeck.filter((l) => chunkIds.has(l.id)),
      visibleLower: lowerDeck.filter((l) => chunkIds.has(l.id)),
    };
  }, [letters, lowerDeck, page, paginatedMode, totalPages, upperDeck]);

  function handleModeSwitch(nextPaginated: boolean) {
    setPaginatedMode(nextPaginated);
    setPage(0);
    setMatched(new Set());
    setSelectedUpper(null);
    setMessage("");
  }

  function goToPage(nextPage: number) {
    const safePage = ((nextPage % totalPages) + totalPages) % totalPages;
    setPage(safePage);
    setMatched(new Set());
    setSelectedUpper(null);
    setMessage("");
  }

  function handleUpperClick(letter: GameLetter) {
    if (matched.has(letter.id)) return;
    setSelectedUpper(letter.id);
    setMessage("");
    playChildFeedback("tap");
    speakText(letter.uppercase);
  }

  async function handleLowerClick(letter: GameLetter) {
    if (!selectedUpper || matched.has(letter.id)) return;
    if (selectedUpper !== letter.id) {
      setMessage("Oops, try again.");
      speakText("Try again");
      setSelectedUpper(null);
      return;
    }

    const next = new Set(matched);
    next.add(letter.id);
    setMatched(next);
    setSelectedUpper(null);
    playChildFeedback("tap");

    const pageDone = activeLetters.every((l) => next.has(l.id));
    if (pageDone) {
      if (paginatedMode && page + 1 < totalPages) {
        setMessage(`Set ${page + 1} complete! Moving to the next letters… 🎉`);
        playChildFeedback("celebrate");
        speakText("Great job! Next set!");
        void submitProgress(activeLetters, false).catch(() => {});
        window.setTimeout(() => goToPage(page + 1), 1000);
      } else {
        setMessage("All matched! Great job! 🎉");
        playChildFeedback("celebrate");
        toast.celebrate("Uppercase ↔ Lowercase complete!");
        speakText("All matched! Great job!");
        try {
          await submitProgress(activeLetters, true);
        } catch {
          setMessage("All matched! Progress saved offline.");
        }
      }
    } else {
      setMessage(`Correct! ${letter.uppercase} matches ${letter.lowercase} 🎉`);
      speakText(`Correct! ${letter.uppercase}`);
    }
  }

  if (letters.length === 0) {
    return (
      <section className="p-4">
        <h1 className="mb-4 text-2xl font-bold text-foreground">Match Uppercase ↔ Lowercase</h1>
        <p className="text-foreground/70">No letters are available yet.</p>
      </section>
    );
  }

  // Fallback shuffle if decks were empty
  const upperList = visibleUpper.length > 0 ? visibleUpper : shuffle(activeLetters);
  const lowerList = visibleLower.length > 0 ? visibleLower : shuffle(activeLetters);

  return (
    <section className="mx-auto max-w-2xl p-2 sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Match Uppercase ↔ Lowercase</h1>
          <p className="text-sm text-foreground/75">
            Tap an uppercase letter, then tap its matching lowercase letter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleModeSwitch(true)}
            aria-pressed={paginatedMode}
            className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              paginatedMode
                ? "bg-primary text-primary-foreground"
                : "border border-surface-border bg-surface text-foreground"
            }`}
          >
            6 Pairs / Page
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch(false)}
            aria-pressed={!paginatedMode}
            className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              !paginatedMode
                ? "bg-primary text-primary-foreground"
                : "border border-surface-border bg-surface text-foreground"
            }`}
          >
            All {letters.length}
          </button>
        </div>
      </div>

      {paginatedMode && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-card-border bg-card px-3 py-2 text-xs font-bold text-foreground">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            className="min-h-9 rounded-lg border border-surface-border bg-surface px-3 py-1 text-foreground"
          >
            ◀ Prev Set
          </button>
          <span>
            Set {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            className="min-h-9 rounded-lg border border-surface-border bg-surface px-3 py-1 text-foreground"
          >
            Next Set ▶
          </button>
        </div>
      )}

      {message && (
        <p role="status" aria-live="polite" className="mb-3 text-center text-base font-bold text-primary">
          {message}
        </p>
      )}

      <div className="grid grid-cols-2 gap-6">
        <div className="flex flex-col items-center">
          <h2 className="mb-3 text-lg font-extrabold text-foreground">Uppercase</h2>
          <div className="grid w-full max-w-44 gap-2.5">
            {upperList.map((letter) => {
              const isMatched = matched.has(letter.id);
              const isSelected = selectedUpper === letter.id;
              return (
                <button
                  key={letter.id}
                  type="button"
                  onClick={() => handleUpperClick(letter)}
                  disabled={isMatched}
                  aria-pressed={isSelected}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-2xl font-extrabold shadow-sm transition ${
                    isMatched
                      ? "border-emerald-500 bg-emerald-500/20 text-foreground"
                      : isSelected
                        ? "border-primary bg-primary text-primary-foreground ring-2 ring-ring"
                        : "border-surface-border bg-surface text-foreground hover:border-primary"
                  }`}
                >
                  <span>{letter.uppercase}</span>
                  {isMatched && <span className="text-sm text-emerald-500" aria-hidden="true">✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <h2 className="mb-3 text-lg font-extrabold text-foreground">Lowercase</h2>
          <div className="grid w-full max-w-44 gap-2.5">
            {lowerList.map((letter) => {
              const isMatched = matched.has(letter.id);
              return (
                <button
                  key={letter.id}
                  type="button"
                  onClick={() => void handleLowerClick(letter)}
                  disabled={isMatched}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-2xl font-extrabold shadow-sm transition ${
                    isMatched
                      ? "border-emerald-500 bg-emerald-500/20 text-foreground"
                      : "border-surface-border bg-surface text-foreground hover:border-primary"
                  }`}
                >
                  <span>{letter.lowercase}</span>
                  {isMatched && <span className="text-sm text-emerald-500" aria-hidden="true">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
