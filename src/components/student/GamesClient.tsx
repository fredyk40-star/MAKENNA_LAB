"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gamepad2, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { GameItem, GameScoreResult } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

const EMOJIS = ["🌟", "🚀", "🧩", "🎨", "🔬", "📚", "🎵", "🌍"];

type Card = { id: string; emoji: string; matched: boolean };

function buildDeck(game: GameItem): Card[] {
  const seed = game.code.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
  const cards = EMOJIS.slice(seed % (EMOJIS.length - 2), seed % (EMOJIS.length - 2) + 3)
    .flatMap((emoji, pair) => [
      { id: `${game.id}-${pair}-a`, emoji, matched: false },
      { id: `${game.id}-${pair}-b`, emoji, matched: false },
    ]);
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
}

export function GamesClient({
  games,
  ageGroup,
}: {
  games: GameItem[];
  ageGroup: AgeGroup;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const [active, setActive] = useState<GameItem | null>(null);
  const [deck, setDeck] = useState<Card[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<GameScoreResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tone = personalize(ageGroup);

  async function recordScore(score: number) {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post(`/api/student/games/${active.id}/score`, { score });
      if (!data.ok) {
        setError(data.error?.message ?? "Your score could not be saved.");
        return;
      }
      setResult(data.result as GameScoreResult);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function flip(position: number) {
    if (busy || result || flipped.includes(position) || deck[position]?.matched) return;
    const next = [...flipped, position];
    setFlipped(next);
    if (next.length < 2) return;

    const [first, second] = next;
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    const cards = [...deck];

    if (cards[first]!.emoji === cards[second]!.emoji) {
      cards[first]!.matched = true;
      cards[second]!.matched = true;
      setDeck(cards);
      setFlipped([]);
      if (cards.every((card) => card.matched)) {
        const score = Math.max(20, 100 - Math.max(0, nextMoves - 3) * 10);
        void recordScore(score);
      }
    } else {
      window.setTimeout(() => setFlipped([]), 750);
    }
  }

  function start(game: GameItem) {
    setActive(game);
    setDeck(buildDeck(game));
    setFlipped([]);
    setMoves(0);
    setResult(null);
    setError(null);
  }

  return (
    <div className="space-y-6">
      {!active ? (
        <StudentCard
          title="Learning games"
          description="Play a real memory challenge and earn XP from your own result."
          icon={Gamepad2}
          tone="emerald"
        >
          {games.length === 0 ? (
            <EmptyState icon={Gamepad2}>
              No games are available for your age group yet.
            </EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {games.map((game) => (
                <li key={game.id} className="rounded-2xl border border-white/10 bg-black/20 p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-violet-400/15 text-violet-300">
                      <Gamepad2 className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-white">{game.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-white/50">{game.description}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/25 bg-violet-400/10 px-2.5 py-1 text-violet-100">
                      <Sparkles className="size-3" aria-hidden /> {game.rewardXp} XP
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-white/55">
                      Best {game.bestScore ?? "—"}
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-white/55">
                      {game.plays} plays
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => start(game)}
                    disabled={!ready}
                    className={`mt-5 w-full rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 font-semibold text-white transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
                  >
                    Play now
                  </button>
                </li>
              ))}
            </ul>
          )}
        </StudentCard>
      ) : (
        <StudentCard
          title={active.title}
          description="Find the three matching pairs. Fewer moves means a higher score."
          icon={Gamepad2}
          tone="violet"
          action={
            <button
              type="button"
              onClick={() => start(active)}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10"
            >
              <RotateCcw className="size-3.5" aria-hidden /> Restart
            </button>
          }
        >
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
          <div className="mb-4 flex flex-wrap gap-3 text-xs text-white/55">
            <span>Moves: <strong className="text-white">{moves}</strong></span>
            <span>Reward: <strong className="text-violet-200">{active.rewardXp} XP</strong></span>
          </div>
          <div className="grid max-w-md grid-cols-3 gap-3">
            {deck.map((card, position) => {
              const shown = flipped.includes(position) || card.matched;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => flip(position)}
                  disabled={shown || Boolean(result)}
                  aria-label={shown ? `Card ${position + 1}: ${card.emoji}` : `Hidden card ${position + 1}`}
                  className={`flex aspect-square items-center justify-center rounded-2xl border text-3xl transition ${
                    card.matched
                      ? "border-emerald-400/40 bg-emerald-400/15"
                      : shown
                        ? "border-sky-400/40 bg-sky-400/15"
                        : "border-white/15 bg-white/5 hover:border-white/35"
                  }`}
                >
                  {shown ? card.emoji : "?"}
                </button>
              );
            })}
          </div>
          {result && (
            <div className="mt-6 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5">
              <p className="flex items-center gap-2 text-lg font-bold text-emerald-100">
                <Trophy className="size-5" aria-hidden /> You scored {result.score}!
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm text-emerald-100/80">
                <Star className="size-4" aria-hidden /> +{result.xpAwarded} XP added to your record.
              </p>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="mt-4 rounded-full border border-emerald-300/30 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/15"
              >
                Back to games
              </button>
            </div>
          )}
          {busy && <p className="mt-4 text-sm text-white/50">Saving your score…</p>}
        </StudentCard>
      )}
    </div>
  );
}
