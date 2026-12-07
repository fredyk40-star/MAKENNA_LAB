"use client";

import { useMemo, useState, useTransition } from "react";
import { BookA, CheckCircle2, Search, Sparkles, Volume2 } from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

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
  const [activeId, setActiveId] = useState<string | null>(wordOfDay?.id ?? initialWords[0]?.id ?? null);
  const [learned, setLearned] = useState<Set<string>>(new Set(initialWords.filter((w) => w.isLearned).map((w) => w.id)));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const { post } = useAuthFetch();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialWords.filter((w) => {
      if (category && w.category !== category) return false;
      if (!q) return true;
      return w.word.toLowerCase().includes(q) || w.definition.toLowerCase().includes(q) || (w.category ?? "").toLowerCase().includes(q);
    });
  }, [initialWords, query, category]);

  const active = filtered.find((w) => w.id === activeId) ?? filtered[0] ?? wordOfDay ?? initialWords[0] ?? null;

  function speak(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  function markLearned(wordId: string) {
    startTransition(async () => {
      setMessage(null);
      const result = await post("/api/student/vocabulary/learn", { wordId });
      if (!result.ok) {
        setMessage(result.error?.message ?? "Could not save progress. Try again.");
        return;
      }
      setLearned((prev) => new Set([...prev, wordId]));
      setMessage("Saved as learned.");
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">Word of the day</p>
          <p className="mt-2 text-lg font-bold text-foreground sm:text-xl">{wordOfDay ? `${wordOfDay.emoji ?? "📘"} ${wordOfDay.word}` : "Coming soon"}</p>
          <p className="mt-1 text-sm text-foreground/60">A new word every day, also sent to your notifications.</p>
        </div>
        <div className="rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-200">Words learned</p>
          <p className="mt-2 text-lg font-bold text-foreground sm:text-xl">{learned.size} / {total}</p>
          <p className="mt-1 text-sm text-foreground/60">Mark words as learned as you go.</p>
        </div>
        <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">How to use</p>
          <p className="mt-2 text-sm text-foreground/75">Open a word, listen, read the example, then mark it learned.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search words..."
              className="w-full rounded-xl border border-foreground/15 bg-background/40 py-2.5 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/40"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategory("")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!category ? "bg-emerald-400/15 text-emerald-200" : "bg-foreground/5 text-foreground/60"}`}>All</button>
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${category === c ? "bg-emerald-400/15 text-emerald-200" : "bg-foreground/5 text-foreground/60"}`}>{c}</button>
            ))}
          </div>
          <div className="mt-4 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {filtered.map((w) => {
              const isActive = active?.id === w.id;
              const isLearned = learned.has(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setActiveId(w.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${isActive ? "border-emerald-400/30 bg-emerald-400/10" : "border-foreground/10 bg-foreground/[0.02] hover:bg-foreground/[0.05]"}`}
                >
                  <span className="text-lg">{w.emoji ?? "🔤"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{w.word}</span>
                    <span className="block truncate text-xs text-foreground/45 capitalize">{w.partOfSpeech ?? "word"}</span>
                  </span>
                  {isLearned && <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-label="Learned" />}
                </button>
              );
            })}
            {filtered.length === 0 && <p className="px-2 py-6 text-sm text-foreground/45">No words match your search.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-5 sm:p-6">
          {active ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                    <Sparkles className="size-3.5" aria-hidden /> Vocabulary card
                  </p>
                  <h2 className="mt-3 text-3xl font-bold text-foreground">{active.emoji ?? "📘"} {active.word}</h2>
                  <p className="mt-1 text-sm text-foreground/55 capitalize">
                    {active.partOfSpeech ?? "word"}{active.pronunciation ? ` · ${active.pronunciation}` : ""} · Level {active.difficultyLevel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speak(`${active.word}. ${active.definition}. Example: ${active.exampleSentence ?? ""}`)}
                  className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm font-semibold text-foreground/80 hover:bg-foreground/10"
                >
                  <Volume2 className="size-4" aria-hidden /> Listen
                </button>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-foreground/10 bg-black/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Definition</p>
                  <p className="mt-2 text-base leading-relaxed text-foreground/85">{active.definition}</p>
                </div>
                <div className="rounded-2xl border border-foreground/10 bg-black/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Example</p>
                  <p className="mt-2 text-base leading-relaxed text-foreground/85">{active.exampleSentence ?? "—"}</p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-foreground/10 bg-black/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Usage tip</p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/75">{active.usageTip ?? "Use this word in your own sentence today."}</p>
                </div>
                <div className="rounded-2xl border border-foreground/10 bg-black/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Synonyms</p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/75">{active.synonyms.length > 0 ? active.synonyms.join(", ") : "—"}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={pending || learned.has(active.id)}
                  onClick={() => markLearned(active.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckCircle2 className="size-4" aria-hidden />
                  {learned.has(active.id) ? "Learned" : pending ? "Saving..." : "Mark as learned"}
                </button>
                {message && <p className="text-sm text-foreground/60">{message}</p>}
              </div>
            </>
          ) : (
            <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
              <BookA className="size-10 text-foreground/25" aria-hidden />
              <p className="mt-3 text-sm text-foreground/55">Select a word to start learning.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
