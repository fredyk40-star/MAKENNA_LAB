"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudUpload, Gamepad2, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { enqueueSubmission } from "@/lib/pwa/offline-queue";
import type { GameItem, GameResultDto, GameSessionDto } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

type ResponseValue = string | string[];
type AnswerMap = Record<string, ResponseValue>;

function elapsedSeconds(startedAt: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
}

function newClientSessionId(): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `game-${random}`;
}

const ENGINE_LABELS: Record<string, string> = {
  "maths-challenge": "Maths challenge",
  "word-matching": "Word matching",
  "memory-cards": "Memory cards",
  "science-challenge": "Science challenge",
  "pattern-recognition": "Pattern recognition",
  "coding-logic": "Coding logic",
};

export function GamesClient({
  games,
  ageGroup,
  recommendedGameId,
}: {
  games: GameItem[];
  ageGroup: AgeGroup;
  recommendedGameId?: string;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const tone = personalize(ageGroup);
  const [active, setActive] = useState<GameItem | null>(null);
  const [session, setSession] = useState<GameSessionDto | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [result, setResult] = useState<GameResultDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const clientSessionIdRef = useRef<string | null>(null);
  const orderedGames = recommendedGameId
    ? [...games].sort((a, b) => Number(b.id === recommendedGameId) - Number(a.id === recommendedGameId))
    : games;

  async function start(game: GameItem) {
    setBusy(true);
    setError(null);
    const clientSessionId = newClientSessionId();
    clientSessionIdRef.current = clientSessionId;
    try {
      const data = await post(`/api/student/games/${game.id}/start`, { clientSessionId });
      if (!data.ok) {
        setError(data.error?.message ?? "Your game could not start.");
        return;
      }
      setActive(game);
      setSession(data.session as GameSessionDto);
      setAnswers({});
      setFlipped([]);
      setMatched([]);
      setResult(null);
      setQueued(false);
    } catch {
      setError("Your game could not start. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(finalAnswers: AnswerMap = answers) {
    if (!session || queued) return;
    setBusy(true);
    setError(null);

    const clientSessionId = clientSessionIdRef.current ?? session.sessionId;
    const submitKey = `game:${clientSessionId}`;
    const url = `/api/student/games/sessions/${session.sessionId}/submit`;
    const body = {
      answers: Object.entries(finalAnswers).map(([itemId, response]) => ({ itemId, response })),
      durationSeconds: elapsedSeconds(session.startedAt),
    };

    try {
      let data;
      try {
        data = await post(url, body);
      } catch {
        await enqueueSubmission({
          id: `game:${session.sessionId}:${submitKey}`,
          kind: "game",
          url,
          method: "POST",
          body,
          idempotencyKey: submitKey,
        });
        setQueued(true);
        return;
      }

      if (!data.ok) {
        setError(data.error?.message ?? "Your score could not be saved.");
        return;
      }
      setResult(data.result as GameResultDto);
      router.refresh();
    } catch {
      setError("Your score could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function flip(itemId: string) {
    if (busy || result || flipped.includes(itemId) || matched.includes(itemId)) return;
    const cards = session?.items ?? [];
    const next = [...flipped, itemId];
    setFlipped(next);
    if (next.length < 2) return;

    const [first, second] = next;
    const firstCard = cards.find((card) => card.itemId === first);
    const secondCard = cards.find((card) => card.itemId === second);
    if (firstCard?.image && firstCard.image === secondCard?.image) {
      const pair = [first, second];
      setMatched((current) => [...current, ...pair]);
      setFlipped([]);
      const nextAnswers: AnswerMap = { ...answers, [first]: pair, [second]: pair };
      setAnswers(nextAnswers);
      if (matched.length + pair.length === cards.length) void submit(nextAnswers);
    } else {
      window.setTimeout(() => setFlipped([]), 700);
    }
  }

  const items = session?.items ?? [];

  return (
    <div className="space-y-6">
      {!active || !session ? (
        <StudentCard
          title="Learning games"
          description="Play a short challenge created for your age group. Your score is graded on the server."
          icon={Gamepad2}
          tone="emerald"
        >
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
          {games.length === 0 ? (
            <EmptyState icon={Gamepad2}>No games are available for your age group yet.</EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {orderedGames.map((game) => (
                <li key={game.id} className="rounded-2xl border border-foreground/10 bg-black/20 p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                      <Gamepad2 className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-foreground">{game.title}</h3>
                      {game.id === recommendedGameId && (
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                          Recommended for you
                        </p>
                      )}
                      <p className="mt-1 text-xs leading-relaxed text-foreground/50">{game.description}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-emerald-100">
                      <Sparkles className="size-3" aria-hidden /> {game.rewardXp} XP
                    </span>
                    <span className="rounded-full border border-foreground/12 bg-foreground/5 px-2.5 py-1 text-foreground/55">
                      Best {game.bestScore ?? "—"}
                    </span>
                    <span className="rounded-full border border-foreground/12 bg-foreground/5 px-2.5 py-1 text-foreground/55">
                      {game.plays} plays
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void start(game)}
                    disabled={busy || !ready}
                    className={`mt-5 w-full rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
                  >
                    {busy ? "Starting…" : "Play now"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </StudentCard>
      ) : (
        <StudentCard
          title={active.title}
          description={ENGINE_LABELS[session.engine] ?? "Learning challenge"}
          icon={Gamepad2}
          tone="violet"
          action={
            <button
              type="button"
              onClick={() => void start(active)}
              className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10"
            >
              <RotateCcw className="size-3.5" aria-hidden /> New round
            </button>
          }
        >
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

          {queued ? (
            <div className="rounded-2xl border border-sky-400/25 bg-sky-400/10 p-5">
              <p className="flex items-center gap-2 text-lg font-bold text-sky-100">
                <CloudUpload className="size-5" aria-hidden /> Score saved offline
              </p>
              <p className="mt-2 text-sm leading-relaxed text-sky-100/75">
                We&apos;ll send it for server grading when you reconnect. XP and badges are granted
                once, by Makenna, so this round cannot be rewarded twice.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void start(active)}
                  className="rounded-full border border-sky-300/30 px-4 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-400/15"
                >
                  Play another round
                </button>
                <Link href="/student/dashboard" className="rounded-full bg-foreground/10 px-4 py-2 text-xs font-semibold text-foreground/80">
                  Back to dashboard
                </Link>
              </div>
            </div>
          ) : result ? (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5">
              <p className="flex items-center gap-2 text-lg font-bold text-emerald-100">
                <Trophy className="size-5" aria-hidden /> You scored {result.score}%!
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm text-emerald-100/80">
                <Star className="size-4" aria-hidden /> {result.correctCount} of {result.totalCount} correct · +{result.xpAwarded} XP
                {result.starsAwarded > 0 ? ` · +${result.starsAwarded} ★` : ""}
              </p>
              <div className="mt-4 space-y-2">
                {result.details.map((detail) => (
                  <div key={detail.itemId} className="rounded-xl border border-foreground/10 bg-black/20 p-3 text-xs">
                    <p className="font-semibold text-foreground">{detail.prompt}</p>
                    <p className={detail.isCorrect ? "mt-1 text-emerald-200" : "mt-1 text-rose-200"}>
                      {detail.isCorrect ? "Correct" : `Correct answer: ${detail.correctAnswer}`}
                    </p>
                    <p className="mt-1 text-foreground/50">{detail.explanation}</p>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActive(null);
                  setSession(null);
                }}
                className="mt-4 rounded-full border border-emerald-300/30 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/15"
              >
                Back to games
              </button>
            </div>
          ) : session.engine === "memory-cards" ? (
            <>
              <p className="mb-4 text-xs text-foreground/50">Turn over two cards and find each matching pair.</p>
              <div className="grid max-w-md grid-cols-3 gap-3">
                {items.map((item) => {
                  const shown = flipped.includes(item.itemId) || matched.includes(item.itemId);
                  return (
                    <button
                      key={item.itemId}
                      type="button"
                      onClick={() => flip(item.itemId)}
                      disabled={shown || busy}
                      aria-label={shown ? `Card: ${item.image}` : "Hidden card"}
                      className={`flex aspect-square items-center justify-center rounded-2xl border text-3xl transition ${
                        matched.includes(item.itemId)
                          ? "border-emerald-400/40 bg-emerald-400/15"
                          : shown
                            ? "border-sky-400/40 bg-sky-400/15"
                            : "border-foreground/15 bg-foreground/5 hover:border-foreground/35"
                      }`}
                    >
                      {shown ? item.image : "?"}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <p className="mb-4 text-xs text-foreground/50">{tone.instructions}</p>
              <div className="space-y-4">
                {items.map((item, position) => (
                  <div key={item.itemId} className="rounded-2xl border border-foreground/10 bg-black/20 p-4">
                    <p className="text-sm font-semibold text-foreground">{position + 1}. {item.prompt}</p>
                    {item.choices?.length ? (
                      <select
                        value={typeof answers[item.itemId] === "string" ? (answers[item.itemId] as string) : ""}
                        onChange={(event) =>
                          setAnswers((current) => ({ ...current, [item.itemId]: event.target.value }))
                        }
                        className="mt-3 w-full rounded-xl border border-foreground/15 bg-black/30 px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
                      >
                        <option value="">Choose an answer…</option>
                        {item.choices.map((choice) => (
                          <option key={choice} value={choice}>{choice}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={typeof answers[item.itemId] === "string" ? (answers[item.itemId] as string) : ""}
                        onChange={(event) =>
                          setAnswers((current) => ({ ...current, [item.itemId]: event.target.value }))
                        }
                        placeholder="Type your answer"
                        maxLength={1000}
                        className="mt-3 w-full rounded-xl border border-foreground/15 bg-black/25 px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
                      />
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy || items.some((item) => !answers[item.itemId])}
                className={`mt-5 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
              >
                <Trophy className="size-4" aria-hidden /> {busy ? "Checking…" : "Finish game"}
              </button>
            </>
          )}
          {busy && !result && <p className="mt-4 text-sm text-foreground/50">Working…</p>}
        </StudentCard>
      )}
    </div>
  );
}
