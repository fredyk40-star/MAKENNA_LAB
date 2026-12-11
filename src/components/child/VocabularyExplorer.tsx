"use client";

import { useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Search, Shuffle, Sparkles } from "lucide-react";

import { SpeakButton } from "@/components/child/SpeakButton";

type Example = {
  id: string;
  word: string;
  description: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
};

type Letter = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
  examples: Example[];
};

/**
 * Child vocabulary browser. One letter at a time keeps the page short on a
 * phone, and search can still reach every word across the alphabet.
 */
export function VocabularyExplorer({ letters }: { letters: Letter[] }) {
  const firstWithWords = letters.find((letter) => letter.examples.length > 0) ?? letters[0];
  const [activeId, setActiveId] = useState(firstWithWords?.id ?? "");
  const [query, setQuery] = useState("");

  const wordCount = useMemo(
    () => letters.reduce((total, letter) => total + letter.examples.length, 0),
    [letters],
  );

  const active = letters.find((letter) => letter.id === activeId) ?? firstWithWords ?? null;
  const activeIndex = letters.findIndex((letter) => letter.id === active?.id);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return letters.flatMap((letter) =>
      letter.examples
        .filter(
          (example) =>
            example.word.toLowerCase().includes(q) ||
            (example.description ?? "").toLowerCase().includes(q),
        )
        .map((example) => ({ letter, example })),
    );
  }, [letters, query]);

  function selectLetter(id: string) {
    setActiveId(id);
    setQuery("");
  }

  function step(dir: -1 | 1) {
    if (letters.length === 0) return;
    const next = letters[(activeIndex + dir + letters.length) % letters.length];
    if (next) selectLetter(next.id);
  }

  function surprise() {
    const withWords = letters.filter((letter) => letter.examples.length > 0);
    const pool = withWords.length > 0 ? withWords : letters;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) selectLetter(pick.id);
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      {/* Hero + summary */}
      <section className="relative overflow-hidden rounded-3xl border border-card-border bg-[radial-gradient(circle_at_top_right,rgba(254,150,119,0.24),transparent_55%),linear-gradient(135deg,rgba(246,70,104,0.10),rgba(152,64,99,0.08))] p-4 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-6 -top-8 text-7xl opacity-20 motion-safe:animate-pulse">
          📚
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          <Sparkles className="size-3.5" aria-hidden /> Vocabulary playground
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Words for every letter
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-foreground/65">
          Pick a letter to see its words, tap Listen to hear one, or search for a word you already know.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full border border-card-border bg-card px-3 py-1.5 text-foreground/70">
            {letters.length} letters
          </span>
          <span className="rounded-full border border-card-border bg-card px-3 py-1.5 text-foreground/70">
            {wordCount} words
          </span>
          <button
            type="button"
            onClick={surprise}
            className="inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card px-3 py-1.5 text-foreground/75 transition hover:bg-foreground/5 active:scale-95"
          >
            <Shuffle className="size-3.5" aria-hidden /> Surprise me
          </button>
        </div>
      </section>

      {letters.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-card-border bg-card p-6 text-center text-sm text-foreground/60">
          No vocabulary words have been added yet.
        </p>
      ) : (
        <>
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search any word…"
              aria-label="Search vocabulary words"
              className="w-full rounded-2xl border border-card-border bg-card py-3 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-primary/50"
            />
          </div>

          {/* Alphabet strip */}
          <div
            role="group"
            aria-label="Choose a letter"
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {letters.map((letter) => {
              const isActive = !query && letter.id === active?.id;
              return (
                <button
                  key={letter.id}
                  type="button"
                  onClick={() => selectLetter(letter.id)}
                  aria-pressed={isActive}
                  className={`relative flex size-10 shrink-0 items-center justify-center rounded-xl border text-base font-bold transition active:scale-90 ${
                    isActive
                      ? "border-primary bg-primary text-primary-foreground shadow-md"
                      : "border-card-border bg-card text-foreground/70 hover:bg-foreground/5"
                  }`}
                  title={`${letter.uppercase} — ${letter.examples.length} word${letter.examples.length === 1 ? "" : "s"}`}
                >
                  {letter.uppercase}
                  {letter.examples.length > 0 ? (
                    <span
                      aria-hidden
                      className={`absolute right-1 top-1 size-1.5 rounded-full ${
                        isActive ? "bg-primary-foreground/80" : "bg-primary/70"
                      }`}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {query.trim() ? (
            <section aria-live="polite" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground">
                  {results.length} word{results.length === 1 ? "" : "s"} for “{query.trim()}”
                </h2>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Clear search
                </button>
              </div>
              {results.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-card-border bg-card p-6 text-center text-sm text-foreground/60">
                  No words match that search yet. Try another spelling.
                </p>
              ) : (
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map(({ letter, example }) => (
                    <WordCard key={example.id} letter={letter} example={example} onOpenLetter={() => selectLetter(letter.id)} />
                  ))}
                </ul>
              )}
            </section>
          ) : active ? (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous letter"
                  className="flex size-9 items-center justify-center rounded-full border border-card-border bg-card text-foreground/70 transition hover:bg-foreground/5 active:scale-90"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-bold text-foreground">
                    <span className="text-primary">{active.uppercase}{active.lowercase}</span> · {active.name}
                  </h2>
                  <p className="text-xs text-foreground/50">
                    {active.examples.length} word{active.examples.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next letter"
                  className="flex size-9 items-center justify-center rounded-full border border-card-border bg-card text-foreground/70 transition hover:bg-foreground/5 active:scale-90"
                >
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>

              {active.examples.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-card-border bg-card p-8 text-center">
                  <BookOpen className="mx-auto size-8 text-foreground/25" aria-hidden />
                  <p className="mt-2 font-semibold text-foreground">Words are on the way</p>
                  <p className="mt-1 text-sm text-foreground/55">
                    {active.uppercase} does not have any words yet. Try another letter!
                  </p>
                </div>
              ) : (
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {active.examples.map((example) => (
                    <WordCard key={example.id} letter={active} example={example} />
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function WordCard({
  letter,
  example,
  onOpenLetter,
}: {
  letter: Letter;
  example: Example;
  onOpenLetter?: () => void;
}) {
  return (
    <li className="flex gap-3 rounded-2xl border border-card-border bg-card p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      {example.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={example.imageUrl}
          alt={example.word}
          loading="lazy"
          className="size-16 shrink-0 rounded-xl object-contain"
        />
      ) : (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl font-bold text-primary">
          {letter.uppercase}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-lg font-bold leading-tight text-foreground">{example.word}</p>
          {onOpenLetter ? (
            <button
              type="button"
              onClick={onOpenLetter}
              className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary"
              aria-label={`Open letter ${letter.uppercase}`}
            >
              {letter.uppercase}
            </button>
          ) : null}
        </div>
        {example.description ? (
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-foreground/55">
            {example.description}
          </p>
        ) : null}
        <SpeakButton audioUrl={example.audioUrl} text={example.word} className="!mt-1.5 px-2.5 py-1" />
      </div>
    </li>
  );
}
