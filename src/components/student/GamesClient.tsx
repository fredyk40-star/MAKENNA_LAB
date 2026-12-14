"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CloudUpload, Filter, Gamepad2, RotateCcw, Search, Sparkles, Star, Trophy } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ChoiceView } from "@/components/student/game-views/ChoiceView";
import { isAnswerComplete } from "@/components/student/game-views/completion";
import { MemoryView } from "@/components/student/game-views/MemoryView";
import { OrderingView } from "@/components/student/game-views/OrderingView";
import { SortingView } from "@/components/student/game-views/SortingView";
import type { AnswerMap, ResponseValue } from "@/components/student/game-views/types";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { enqueueSubmission } from "@/lib/pwa/offline-queue";
import { playStudentSound } from "@/lib/student/sound";
import type { GameItem, GameResultDto, GameSessionDto, StudentGamesCatalog } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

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
  ordering: "Ordering",
  sorting: "Sorting",
};

export function GamesClient({
  catalog,
  ageGroup,
  recommendedGameId,
}: {
  catalog: StudentGamesCatalog;
  ageGroup: AgeGroup;
  recommendedGameId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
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
  // Remount key in page.tsx resets this when catalog query changes.
  const [searchValue, setSearchValue] = useState(catalog.query);

  useEffect(() => {
    if (result) playStudentSound(result.score >= 50 ? "success" : "error");
  }, [result]);

  const games = catalog.items;
  const orderedGames = recommendedGameId
    ? [...games].sort((a, b) => Number(b.id === recommendedGameId) - Number(a.id === recommendedGameId))
    : games;

  function updateParams(next: { q?: string; type?: string; page?: number; scope?: "curated" | "all" }) {
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, value: string | undefined) => {
      if (!value) params.delete(key);
      else params.set(key, value);
    };
    if (next.q !== undefined) set("q", next.q.trim() || undefined);
    if (next.type !== undefined) set("type", next.type || undefined);
    if (next.scope !== undefined) set("scope", next.scope === "all" ? "all" : undefined);
    if (next.page !== undefined) {
      if (next.page <= 1) params.delete("page");
      else params.set("page", String(next.page));
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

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

  function updateAnswer(itemId: string, value: ResponseValue) {
    setAnswers((current) => ({ ...current, [itemId]: value }));
  }

  const items = session?.items ?? [];
  const instructions =
    session?.engine === "ordering"
      ? "Tap the pieces in the correct order."
      : session?.engine === "sorting"
        ? "Choose the bucket where each item belongs."
        : tone.instructions;

  const hasFilters = Boolean(catalog.query || catalog.type || !catalog.curatedOnly);
  const showingStart = catalog.total === 0 ? 0 : (catalog.page - 1) * catalog.pageSize + 1;
  const showingEnd = Math.min(catalog.total, catalog.page * catalog.pageSize);

  return (
    <div className="space-y-4 sm:space-y-6">
      {!active || !session ? (
        <StudentCard
          title="Learning games"
          description="Play a short challenge created for your age group. Your score is graded on the server."
          icon={Gamepad2}
          tone="emerald"
        >
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

          <div className="mb-4 grid gap-3 rounded-2xl border border-foreground/10 bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground/65">
                <Search className="size-3.5" aria-hidden /> Search games
              </span>
              <div className="flex gap-2">
                <input
                  type="search"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") updateParams({ q: searchValue, page: 1 });
                  }}
                  placeholder="Search by name..."
                  className="min-h-11 w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-emerald-400/50"
                />
                <button
                  type="button"
                  onClick={() => updateParams({ q: searchValue, page: 1 })}
                  className="min-h-11 rounded-xl border border-foreground/15 px-3 text-sm font-semibold text-foreground/75 transition hover:bg-foreground/10"
                >
                  Go
                </button>
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground/65">
                <Filter className="size-3.5" aria-hidden /> Game type
              </span>
              <select
                value={catalog.type}
                onChange={(event) => updateParams({ type: event.target.value, page: 1 })}
                className="min-h-11 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-400/50"
              >
                <option value="">All types</option>
                {catalog.types.map((gameType) => (
                  <option key={gameType} value={gameType}>
                    {gameType}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateParams({ scope: "curated", page: 1 })}
                className={`min-h-11 rounded-xl border px-3 text-sm font-semibold transition ${catalog.curatedOnly ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-600" : "border-foreground/15 text-foreground/70 hover:bg-foreground/10"}`}
              >
                Featured
              </button>
              <button
                type="button"
                onClick={() => updateParams({ scope: "all", page: 1 })}
                className={`min-h-11 rounded-xl border px-3 text-sm font-semibold transition ${!catalog.curatedOnly ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-600" : "border-foreground/15 text-foreground/70 hover:bg-foreground/10"}`}
              >
                All games
              </button>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/55">
            <p>
              Showing {showingStart}-{showingEnd} of {catalog.total} game{catalog.total === 1 ? "" : "s"}
              {catalog.curatedOnly ? " (featured)" : ""}
              {catalog.query ? ` for “${catalog.query}”` : ""}
              {catalog.type ? ` in ${catalog.type}` : ""}.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchValue("");
                  router.push(pathname);
                }}
                className="rounded-full border border-foreground/15 px-3 py-1.5 font-semibold text-foreground/70 transition hover:bg-foreground/10"
              >
                Clear filters
              </button>
            )}
          </div>

          {games.length === 0 ? (
            <EmptyState icon={Gamepad2}>
              {hasFilters ? "No games match these filters. Try clearing filters or switching to All games." : "No games are available for your age group yet."}
            </EmptyState>
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
                {orderedGames.map((game) => (
                  <li key={game.id} className="student-card-lift group animate-stagger-in flex min-w-0 flex-col rounded-2xl border border-foreground/10 bg-surface p-3 hover:border-emerald-400/30 sm:p-5">
                    <div className="flex items-start gap-2 sm:gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:size-11 sm:rounded-2xl">
                        <Gamepad2 className="size-4 sm:size-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:text-base">{game.title}</h3>
                        {game.id === recommendedGameId && (
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 sm:text-[11px]">
                            Recommended
                          </p>
                        )}
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-foreground/50 sm:text-xs">{game.description}</p>
                        <p className="mt-1 truncate text-[10px] text-foreground/35 sm:text-[11px]">{game.gameType}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] sm:mt-4 sm:gap-2 sm:text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-emerald-600 sm:px-2.5 sm:py-1">
                        <Sparkles className="size-3" aria-hidden /> {game.rewardXp} XP
                      </span>
                      <span className="rounded-full border border-foreground/12 bg-foreground/5 px-2 py-0.5 text-foreground/55 sm:px-2.5 sm:py-1">
                        Best {game.bestScore ?? "—"}
                      </span>
                      <span className="hidden rounded-full border border-foreground/12 bg-foreground/5 px-2.5 py-1 text-foreground/55 sm:inline">
                        {game.plays} plays
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void start(game)}
                      disabled={busy || !ready}
                      data-student-sound="tap"
                      className={`student-cta-sheen mt-3 w-full rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 pt-2.5 pb-2.5 font-semibold text-foreground transition hover:-translate-y-0.5 hover:from-emerald-600 hover:to-indigo-700 active:scale-95 disabled:opacity-40 sm:mt-5 sm:pt-0 sm:pb-0 ${tone.buttonSize}`}
                    >
                      {busy ? "Starting…" : "Play now"}
                    </button>
                  </li>
                ))}
              </ul>

              {catalog.totalPages > 1 && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 pt-4">
                  <p className="text-xs text-foreground/55">
                    Page {catalog.page} of {catalog.totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateParams({ page: catalog.page - 1 })}
                      disabled={catalog.page <= 1}
                      className="min-h-10 rounded-xl border border-foreground/15 px-3 text-sm font-semibold text-foreground/75 transition hover:bg-foreground/10 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => updateParams({ page: catalog.page + 1 })}
                      disabled={catalog.page >= catalog.totalPages}
                      className="min-h-10 rounded-xl border border-foreground/15 px-3 text-sm font-semibold text-foreground/75 transition hover:bg-foreground/10 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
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
            <div className="rounded-2xl border border-sky-400/25 bg-sky-400/10 p-4 sm:p-5">
              <p className="flex items-center gap-2 text-base font-bold text-sky-600 sm:text-lg">
                <CloudUpload className="size-5" aria-hidden /> Score saved offline
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-sky-600/75 sm:mt-2">
                We&apos;ll send it for server grading when you reconnect. XP and badges are granted
                once, by Makenna, so this round cannot be rewarded twice.
              </p>
              <div className="mt-3 flex flex-wrap gap-3 sm:mt-4">
                <button
                  type="button"
                  onClick={() => void start(active)}
                  className="rounded-full border border-sky-300/30 px-4 py-2 text-xs font-semibold text-sky-600 transition hover:bg-sky-400/15"
                >
                  Play another round
                </button>
                <Link href="/student/dashboard" className="rounded-full bg-foreground/10 px-4 py-2 text-xs font-semibold text-foreground/80">
                  Back to dashboard
                </Link>
              </div>
            </div>
          ) : result ? (
            <div className="student-pop-in rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 sm:p-5">
              <p className="flex items-center gap-2 text-base font-bold text-emerald-600 sm:text-lg">
                <Trophy className="size-5 student-twinkle" aria-hidden /> You scored {result.score}%!
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-sm text-emerald-600/80 sm:mt-2">
                <Star className="size-4" aria-hidden /> {result.correctCount} of {result.totalCount} correct · +{result.xpAwarded} XP
                {result.starsAwarded > 0 ? ` · +${result.starsAwarded} ★` : ""}
              </p>
              <div className="mt-3 space-y-2 sm:mt-4">
                {result.details.map((detail) => (
                  <div key={detail.itemId} className="rounded-xl border border-foreground/10 bg-surface p-3 text-xs">
                    <p className="font-semibold text-foreground">{detail.prompt}</p>
                    <p className={detail.isCorrect ? "mt-1 text-emerald-600" : "mt-1 text-rose-600"}>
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
                data-student-sound="tap"
                className="mt-4 rounded-full border border-emerald-300/30 px-4 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/15 active:scale-95"
              >
                Back to games
              </button>
            </div>
          ) : session.engine === "memory-cards" ? (
            <MemoryView
              items={items}
              flipped={flipped}
              matched={matched}
              onFlip={flip}
              disabled={busy}
            />
          ) : (
            <>
              <p className="mb-4 text-xs text-foreground/50">{instructions}</p>
              {session.engine === "ordering" ? (
                <OrderingView items={items} answers={answers} onChange={updateAnswer} disabled={busy} />
              ) : session.engine === "sorting" ? (
                <SortingView items={items} answers={answers} onChange={updateAnswer} disabled={busy} />
              ) : (
                <ChoiceView items={items} answers={answers} onChange={updateAnswer} disabled={busy} />
              )}
              <button
                type="button"
                onClick={() => void submit()}
                disabled={
                  busy ||
                  items.some((item) => !isAnswerComplete(item, session.engine, answers[item.itemId]))
                }
                data-student-sound="tap"
                className={`mt-5 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 font-semibold text-foreground transition hover:-translate-y-0.5 hover:from-emerald-600 hover:to-indigo-700 active:scale-95 disabled:opacity-40 ${tone.buttonSize}`}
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
