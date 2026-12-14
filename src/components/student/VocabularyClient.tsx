"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { BookA, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Search, Shuffle, Sparkles, Volume2, X } from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { useReadAloud } from "@/lib/pwa/speech";

type Word = {
  id: string;
  word: string;
  partOfSpeech: string | null;
  definition: string;
  exampleSentence: string | null;
  pronunciation: string | null;
  usageTip: string | null;
  synonyms: string[];
  category: string | null;
  difficultyLevel: number;
  emoji: string | null;
  isLearned?: boolean;
};

export function VocabularyClient({
  initialWords,
  categories,
  wordOfDay,
  total,
}: {
  initialWords: Word[];
  categories: string[];
  wordOfDay: Word | null;
  total: number;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(wordOfDay?.id ?? initialWords[0]?.id ?? null);
  const [learned, setLearned] = useState<Set<string>>(new Set(initialWords.filter((w) => w.isLearned).map((w) => w.id)));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<"meaning" | "example" | "usage">("meaning");
  const railRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);
  const { post } = useAuthFetch();
  // Shared engine: picks the best installed device voice and respects the
  // learner's read-aloud preference, unlike a bare SpeechSynthesisUtterance.
  const { speak: speakWithEngine, stop: stopSpeech, speakingId } = useReadAloud("en");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialWords.filter((w) => {
      if (category && w.category !== category) return false;
      if (!q) return true;
      return w.word.toLowerCase().includes(q) || w.definition.toLowerCase().includes(q) || (w.category ?? "").toLowerCase().includes(q);
    });
  }, [initialWords, query, category]);

  const active = filtered.find((w) => w.id === activeId) ?? filtered[0] ?? wordOfDay ?? initialWords[0] ?? null;

  const filteredCategories = useMemo(() => {
    const q = categoryQuery.trim().toLowerCase();
    return q ? categories.filter((c) => c.toLowerCase().includes(q)) : categories;
  }, [categories, categoryQuery]);

  function chooseCategory(next: string) {
    setCategory(next);
    setCategoryOpen(false);
    setCategoryQuery("");
  }

  function speak(id: string, text: string) {
    if (speakingId === id) {
      stopSpeech(id);
      return;
    }
    speakWithEngine(id, text);
  }

  function markLearned(wordId: string) {
    startTransition(async () => {
      setMessage(null);
      const result = await post("/api/student/vocabulary/learn", { wordId });
      if (!result.ok) {
        setMessage((result.error as { message?: string } | undefined)?.message ?? "Could not save progress. Try again.");
        return;
      }
      setLearned((prev) => new Set([...prev, wordId]));
      setMessage("Saved as learned.");
    });
  }

  function selectWord(id: string) {
    setActiveId(id);
    setTab("meaning");
    setMessage(null);
    // Auto-scroll to the detail card so learners never have to scroll down
    // manually after picking a word from the rail or the word of the day.
    requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function shuffleWord() {
    if (filtered.length === 0) return;
    const pick = filtered[Math.floor(Math.random() * filtered.length)];
    if (pick) selectWord(pick.id);
  }

  function stepWord(dir: -1 | 1) {
    if (!active || filtered.length === 0) return;
    const idx = filtered.findIndex((w) => w.id === active.id);
    const next = filtered[(idx + dir + filtered.length) % filtered.length];
    if (next) selectWord(next.id);
  }

  function scrollRail(dir: -1 | 1) {
    railRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  }

  const learnedCount = learned.size;
  const progressPct = total > 0 ? Math.min(100, Math.round((learnedCount / total) * 100)) : 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-[radial-gradient(circle_at_top_right,rgba(52,211,153,0.22),transparent_35%),linear-gradient(135deg,rgba(16,185,129,0.12),rgba(14,165,233,0.08),rgba(255,255,255,0.03))] p-4 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="absolute left-[8%] top-[18%] text-2xl text-emerald-600/20 motion-safe:animate-bounce">A</span>
          <span className="absolute right-[12%] top-[14%] text-3xl text-cyan-600/20 motion-safe:animate-bounce">?</span>
          <span className="absolute bottom-[16%] left-[18%] text-2xl text-amber-600/20 motion-safe:animate-pulse">✨</span>
          <span className="absolute bottom-[18%] right-[20%] text-2xl text-sky-600/20 motion-safe:animate-bounce">📚</span>
          <div className="absolute -right-10 -top-10 size-40 rounded-full border border-emerald-300/15 motion-safe:animate-spin" />
          <div className="absolute -right-4 -top-4 size-28 rounded-full border border-cyan-300/15 motion-safe:animate-spin" />
          <div className="absolute right-10 top-10 size-3 rounded-full bg-emerald-300/30 motion-safe:animate-pulse" />
        </div>

        <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600">
              <Sparkles className="size-3.5" aria-hidden /> Word of the day
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:mt-3 sm:text-4xl">
              <span className="mr-2">{wordOfDay?.emoji ?? "📘"}</span>
              {wordOfDay?.word ?? "New word coming soon"}
            </h2>
            <p className="mt-1.5 max-w-2xl line-clamp-3 text-sm leading-relaxed text-foreground/70 sm:mt-2">
              {wordOfDay?.definition ?? "Discover a new word every day. Your daily word is also sent as a notification."}
            </p>
            {wordOfDay?.exampleSentence && (
              <p className="mt-3 text-sm text-foreground/55">
                <span className="font-semibold text-foreground/70">Example:</span> {wordOfDay.exampleSentence}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {wordOfDay && (
              <>
                <button
                  type="button"
                  onClick={() => speak("vocab-word-of-day", `${wordOfDay.word}. ${wordOfDay.definition}`)}
                  aria-pressed={speakingId === "vocab-word-of-day"}
                  className="inline-flex items-center gap-2 rounded-full border border-card-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface"
                >
                  <Volume2 className="size-4" aria-hidden />
                  {speakingId === "vocab-word-of-day" ? "Stop" : "Listen"}
                </button>
                <button
                  type="button"
                  onClick={() => selectWord(wordOfDay.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-emerald-400"
                >
                  <BookA className="size-4" aria-hidden /> Open word
                </button>
              </>
            )}
          </div>
        </div>

        <div className="relative mt-3 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-3">
          <div className="rounded-2xl border border-card-border bg-surface px-2.5 py-2 sm:px-4 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-foreground/45 sm:text-[11px]">Learned</p>
            <p className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-lg">{learnedCount} <span className="text-xs font-medium text-foreground/45 sm:text-sm">/ {total}</span></p>
          </div>
          <div className="rounded-2xl border border-card-border bg-surface px-2.5 py-2 sm:px-4 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-foreground/45 sm:text-[11px]">Progress</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card sm:mt-2 sm:h-2">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-500" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="mt-1 text-[10px] text-foreground/50 sm:text-xs">{progressPct}%</p>
          </div>
          <div className="rounded-2xl border border-card-border bg-surface px-2.5 py-2 sm:px-4 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-foreground/45 sm:text-[11px]">Available</p>
            <p className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-lg">{filtered.length} <span className="text-xs font-medium text-foreground/45 sm:text-sm">shown</span></p>
          </div>
        </div>
      </section>

      {/* Search/filter */}
      <section className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3 sm:p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a word, meaning, or category..."
              className="w-full rounded-xl border border-foreground/15 bg-background/40 py-2.5 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/40"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={shuffleWord} className="inline-flex items-center gap-2 rounded-xl border border-foreground/10 bg-foreground/5 px-3 py-2.5 text-sm font-semibold text-foreground/75 hover:bg-foreground/10">
              <Shuffle className="size-4" aria-hidden /> Shuffle
            </button>
            <button type="button" onClick={() => scrollRail(-1)} className="rounded-xl border border-foreground/10 bg-foreground/5 p-2.5 text-foreground/70 hover:bg-foreground/10" aria-label="Scroll words left"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => scrollRail(1)} className="rounded-xl border border-foreground/10 bg-foreground/5 p-2.5 text-foreground/70 hover:bg-foreground/10" aria-label="Scroll words right"><ChevronRight className="size-4" /></button>
          </div>
        </div>

        {/* One searchable drawer replaces the long horizontal category rail so
            the active word card stays in view on phones. */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryOpen((open) => !open)}
            aria-expanded={categoryOpen}
            aria-controls="vocabulary-categories"
            className={`inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${category ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-600" : "border-foreground/15 bg-foreground/5 text-foreground/75 hover:bg-foreground/10"}`}
          >
            <BookA className="size-4 shrink-0" aria-hidden />
            <span className="truncate capitalize">{category || "All categories"}</span>
            <span className="shrink-0 rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-foreground/60">{categories.length}</span>
            <ChevronDown className={`size-4 shrink-0 transition-transform ${categoryOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {category ? (
            <button
              type="button"
              onClick={() => chooseCategory("")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-foreground/10 bg-foreground/5 px-3 text-xs font-semibold text-foreground/60 hover:bg-foreground/10"
            >
              <X className="size-3.5" aria-hidden /> Clear
            </button>
          ) : null}
          <p className="text-xs text-foreground/45">{filtered.length} word{filtered.length === 1 ? "" : "s"} shown</p>
        </div>

        {categoryOpen && (
          <div id="vocabulary-categories" className="mt-3 rounded-xl border border-foreground/10 bg-background/60 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" />
              <input
                value={categoryQuery}
                onChange={(e) => setCategoryQuery(e.target.value)}
                placeholder="Search categories..."
                aria-label="Search vocabulary categories"
                className="w-full rounded-lg border border-foreground/15 bg-background/60 py-2 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/40"
              />
            </div>
            <div className="mt-2 max-h-56 overflow-y-auto overscroll-contain">
              <button
                type="button"
                onClick={() => chooseCategory("")}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${!category ? "bg-emerald-400/15 font-semibold text-emerald-600" : "text-foreground/70 hover:bg-foreground/5"}`}
              >
                <span>All categories</span>
              </button>
              {filteredCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => chooseCategory(c)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm capitalize transition ${category === c ? "bg-emerald-400/15 font-semibold text-emerald-600" : "text-foreground/70 hover:bg-foreground/5"}`}
                >
                  <span className="truncate">{c}</span>
                  {category === c ? <CheckCircle2 className="size-3.5 shrink-0" aria-hidden /> : null}
                </button>
              ))}
              {filteredCategories.length === 0 && (
                <p className="px-3 py-4 text-center text-xs text-foreground/45">No category matches that search.</p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Sliding word cards */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">Pick a word</h3>
            <p className="text-xs text-foreground/50">Swipe or scroll cards, then open details below.</p>
          </div>
          <p className="text-xs text-foreground/45">{filtered.length} words</p>
        </div>
        <div ref={railRef} className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth">
          {filtered.map((w) => {
            const isActive = active?.id === w.id;
            const isLearned = learned.has(w.id);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => selectWord(w.id)}
                className={`group relative w-[220px] shrink-0 snap-start rounded-2xl border p-4 text-left transition duration-300 hover:-translate-y-1 ${isActive ? "border-emerald-400/40 bg-emerald-400/10 shadow-lg shadow-emerald-950/20" : "border-foreground/10 bg-foreground/[0.03] hover:border-foreground/20 hover:bg-foreground/[0.06]"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-card text-xl">{w.emoji ?? "🔤"}</span>
                  {isLearned && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-600"><CheckCircle2 className="size-3" /> Learned</span>}
                </div>
                <p className="mt-3 truncate text-lg font-bold text-foreground">{w.word}</p>
                <p className="mt-0.5 text-xs capitalize text-foreground/45">{w.partOfSpeech ?? "word"}{w.category ? ` · ${w.category}` : ""}</p>
                <p className="mt-3 line-clamp-2 text-sm text-foreground/65">{w.definition}</p>
                <div className={`mt-4 h-1 rounded-full transition-all ${isActive ? "bg-emerald-400" : "bg-foreground/10 group-hover:bg-foreground/20"}`} />
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="w-full rounded-2xl border border-dashed border-foreground/15 px-6 py-10 text-center text-sm text-foreground/50">
              No words match your search.
            </div>
          )}
        </div>
      </section>

      {/* Detail */}
      <section ref={detailRef} className="scroll-mt-24 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-4 sm:p-6">
        {active ? (
          <div className="space-y-4 sm:space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-600">
                  <Sparkles className="size-3.5" aria-hidden /> Vocabulary card
                </p>
                <h2 className="mt-2 text-2xl font-bold text-foreground sm:mt-3 sm:text-3xl">{active.emoji ?? "📘"} {active.word}</h2>
                <p className="mt-1 text-sm text-foreground/55 capitalize">
                  {active.partOfSpeech ?? "word"}{active.pronunciation ? ` · ${active.pronunciation}` : ""} · Level {active.difficultyLevel}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => stepWord(-1)} className="rounded-full border border-foreground/15 bg-foreground/5 p-2.5 text-foreground/75 hover:bg-foreground/10" aria-label="Previous word"><ChevronLeft className="size-4" /></button>
                <button type="button" onClick={() => stepWord(1)} className="rounded-full border border-foreground/15 bg-foreground/5 p-2.5 text-foreground/75 hover:bg-foreground/10" aria-label="Next word"><ChevronRight className="size-4" /></button>
                <button
                  type="button"
                  onClick={() =>
                    speak(
                      `vocab-${active.id}`,
                      `${active.word}. ${active.definition}. Example: ${active.exampleSentence ?? ""}`,
                    )
                  }
                  aria-pressed={speakingId === `vocab-${active.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-foreground/10"
                >
                  <Volume2 className="size-4" aria-hidden />
                  {speakingId === `vocab-${active.id}` ? "Stop" : "Listen"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {([
                ["meaning", "Meaning"],
                ["example", "Example"],
                ["usage", "Usage"],
              ] as const).map(([key, label]) => (
                <button key={key} type="button" onClick={() => setTab(key)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === key ? "bg-emerald-400/15 text-emerald-600 ring-1 ring-emerald-400/30" : "bg-foreground/5 text-foreground/60 hover:bg-foreground/10"}`}>
                  {label}
                </button>
              ))}
            </div>

            <div key={`${active.id}-${tab}`} className="grid gap-4 md:grid-cols-[minmax(0,1fr)_260px] motion-safe:animate-in fade-in duration-200">
              <div className="rounded-2xl border border-foreground/10 bg-surface p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">
                  {tab === "meaning" ? "Definition" : tab === "example" ? "Example sentence" : "Usage tip"}
                </p>
                <p className="mt-2 text-base leading-relaxed text-foreground/85 sm:mt-3">
                  {tab === "meaning" && active.definition}
                  {tab === "example" && (active.exampleSentence ?? "No example yet for this word.")}
                  {tab === "usage" && (active.usageTip ?? "Try using this word in your own sentence today.")}
                </p>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-surface p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Synonyms</p>
                <div className="mt-2 flex flex-wrap gap-2 sm:mt-3">
                  {active.synonyms.length > 0 ? active.synonyms.map((s) => (
                    <span key={s} className="rounded-full bg-foreground/8 px-3 py-1.5 text-xs text-foreground/75 ring-1 ring-foreground/10">{s}</span>
                  )) : <p className="text-sm text-foreground/55">No synonyms added yet.</p>}
                </div>
                <div className="mt-5 border-t border-foreground/10 pt-4">
                  <p className="text-xs text-foreground/45">Category</p>
                  <p className="mt-1 text-sm font-medium capitalize text-foreground/80">{active.category ?? "General"}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={pending || learned.has(active.id)}
                onClick={() => markLearned(active.id)}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="size-4" aria-hidden />
                {learned.has(active.id) ? "Learned" : pending ? "Saving..." : "Mark as learned"}
              </button>
              {message && <p className="text-sm text-foreground/60">{message}</p>}
            </div>
          </div>
        ) : (
          <div className="flex min-h-[180px] flex-col items-center justify-center text-center">
            <BookA className="size-10 text-foreground/25" aria-hidden />
            <p className="mt-3 text-sm text-foreground/55">Select a word to start learning.</p>
          </div>
        )}
      </section>

    </div>
  );
}
