"use client";

import { useMemo, useState } from "react";

import { SpeakButton } from "@/components/child/SpeakButton";
import {
  AKAN_SYMBOL_CATEGORIES,
  getAkanSymbolByIndex,
  queryAkanSymbols,
  TOTAL_AKAN_SYMBOLS,
  type AkanCulturalSymbol,
  type AkanVirtueCategory,
} from "@/constants/akan-symbols-catalog";
import {
  ADINKRA_STORIES,
  GHANAIAN_LANGUAGE_CODES,
  GHANAIAN_LANGUAGE_PHRASES,
} from "@/constants/ghanaian-culture";
import { playChildFeedback } from "@/lib/child-feedback";
import { languageFor } from "@/lib/learning/language";
import { useReadAloud } from "@/lib/pwa/speech";

const SYMBOLS_PER_PAGE = 8;

export function GhanaianLanguageCulture() {
  const [language, setLanguage] = useState<(typeof GHANAIAN_LANGUAGE_CODES)[number]>("twi");
  const { supported, speakingId, voiceFallback, voiceAvailable, voicesReady, speak, stop } = useReadAloud(language);
  const languageOption = languageFor(language);

  // 10,000-entry Akan cultural symbols archive state
  const [category, setCategory] = useState<AkanVirtueCategory>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [favorites, setFavorites] = useState<AkanCulturalSymbol[]>([]);

  const { items: symbolPage, total, totalPages, page: safePage } = useMemo(
    () => queryAkanSymbols({ category, search, page, pageSize: SYMBOLS_PER_PAGE }),
    [category, search, page],
  );

  function toggleFavorite(symbol: AkanCulturalSymbol) {
    playChildFeedback("tap");
    setFavorites((prev) =>
      prev.some((f) => f.id === symbol.id)
        ? prev.filter((f) => f.id !== symbol.id)
        : [symbol, ...prev].slice(0, 8),
    );
  }

  function jumpToSurpriseSymbol() {
    const idx = Math.floor(Math.random() * TOTAL_AKAN_SYMBOLS);
    setCategory("All");
    setSearch("");
    setPage(Math.floor(idx / SYMBOLS_PER_PAGE) + 1);
    playChildFeedback("tap");
    const chosen = getAkanSymbolByIndex(idx);
    speak(`akan-${chosen.id}`, `${chosen.name}. ${chosen.title}. ${chosen.meaning}`);
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-emerald-600 via-green-700 to-amber-600 p-6 text-white shadow-lg sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wider text-white/85">
          Ghanaian Languages &amp; Culture · {TOTAL_AKAN_SYMBOLS.toLocaleString()} Akan Symbols
        </p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Words from Home</h1>
        <p className="mt-3 max-w-2xl text-white/95">
          Explore greetings in Twi, Ga, Ewe and Dagbani, then discover wisdom from {TOTAL_AKAN_SYMBOLS.toLocaleString()} Akan Adinkra cultural symbols and stories.
        </p>
      </header>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">Say hello</h2>
          <p className="mt-1 text-sm text-foreground/65">
            Choose a language and tap the speaker to practise. Device voices may not be available for every language.
          </p>
        </div>

        {voiceFallback && (
          <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-xs text-amber-100" role="status">
            This device has no {languageOption.label} voice, so the words are read in English. The
            spelling above is still {languageOption.label}.
          </p>
        )}
        {voicesReady && !voiceAvailable && (
          <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-xs text-amber-100" role="status">
            No offline voice is installed on this device. Add a speech voice in device settings to hear these words.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Choose a Ghanaian language">
          {GHANAIAN_LANGUAGE_CODES.map((code) => {
            const option = languageFor(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={language === code}
                onClick={() => {
                  stop();
                  setLanguage(code);
                }}
                className={`min-h-11 rounded-full border px-4 py-2 text-sm font-bold transition ${
                  language === code
                    ? "border-emerald-400 bg-emerald-500 text-white"
                    : "border-card-border bg-background text-foreground hover:bg-foreground/5"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {GHANAIAN_LANGUAGE_PHRASES[language].map((phrase) => {
            const id = `${language}-${phrase.id}`;
            const isSpeaking = speakingId === id;
            return (
              <li key={phrase.id} className="rounded-2xl border border-card-border bg-background p-5">
                <p className="text-sm font-semibold text-foreground/60">{phrase.english}</p>
                <p className="mt-1 text-2xl font-extrabold text-primary" lang={languageOption.speech}>
                  {phrase.local}
                </p>
                <button
                  type="button"
                  disabled={!supported || (voicesReady && !voiceAvailable)}
                  onClick={() => speak(id, phrase.local)}
                  aria-label={`${isSpeaking ? "Stop" : "Listen to"} ${phrase.local} in ${languageOption.label}`}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span aria-hidden="true">{isSpeaking ? "⏹" : "🔊"}</span>
                  {isSpeaking ? "Stop" : "Listen"}
                </button>
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-xs text-foreground/55">
          Words and spellings can vary between communities. Ask a family member or teacher to help you practise.
        </p>
      </section>

      {/* Featured Adinkra stories */}
      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-amber-500">Featured Akan cultural symbols</p>
          <h2 className="mt-1 text-2xl font-extrabold text-foreground">Core Adinkra Ideas</h2>
          <p className="mt-1 text-sm text-foreground/65">
            Adinkra symbols share ideas and values. These emoji are learning reminders, not traditional carved Adinkra artwork.
          </p>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {ADINKRA_STORIES.map((story) => (
            <article key={story.name} className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
              <div className="flex items-center gap-3">
                <span className="text-4xl" aria-hidden="true">{story.reminder}</span>
                <div>
                  <h3 className="text-xl font-extrabold text-foreground">{story.name}</h3>
                  <p className="text-sm font-semibold text-amber-600 dark:text-amber-300">{story.title}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-foreground/75">{story.meaning}</p>
              <p className="mt-3 rounded-xl bg-background/70 p-3 text-sm font-semibold text-foreground">
                Think about it: {story.question}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 10,000-entry Akan Cultural Symbols Explorer */}
      <section aria-labelledby="akan-library-heading" className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-500">
              Heritage Library · {TOTAL_AKAN_SYMBOLS.toLocaleString()} Symbols &amp; Lessons
            </p>
            <h2 id="akan-library-heading" className="mt-1 text-2xl font-extrabold text-foreground">
              Explore {TOTAL_AKAN_SYMBOLS.toLocaleString()} Akan Cultural Symbols
            </h2>
          </div>
          <button
            type="button"
            onClick={jumpToSurpriseSymbol}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow transition hover:brightness-110"
          >
            <span aria-hidden="true">🎲</span>
            <span>Surprise Symbol</span>
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search 10,000 Akan symbols (e.g. Gye Nyame, Akoma, Nyansapo, #120)..."
            aria-label="Search Akan cultural symbols"
            className="min-h-11 w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/50"
          />

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter cultural values">
            {AKAN_SYMBOL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                aria-pressed={category === cat}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  category === cat
                    ? "bg-primary text-primary-foreground"
                    : "border border-card-border bg-background text-foreground/80 hover:bg-foreground/5"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {favorites.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-card-border bg-background/60 p-2">
              <span className="text-xs font-bold text-amber-500">★ Saved Symbols:</span>
              {favorites.map((fav) => (
                <span
                  key={fav.id}
                  className="inline-flex items-center gap-1 rounded-full border border-card-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground"
                >
                  <span aria-hidden="true">{fav.reminder}</span>
                  <span>{fav.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {symbolPage.map((symbol) => {
            const isFav = favorites.some((f) => f.id === symbol.id);
            return (
              <article
                key={symbol.id}
                className="flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-background p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-4xl" aria-hidden="true">{symbol.reminder}</span>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-500">
                          #{symbol.number} · {symbol.category}
                        </p>
                        <h3 className="text-lg font-extrabold text-foreground">{symbol.name}</h3>
                        <p className="text-sm font-semibold text-primary">{symbol.title}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(symbol)}
                      aria-pressed={isFav}
                      aria-label={isFav ? `Remove ${symbol.name} from favorites` : `Save ${symbol.name}`}
                      className="min-h-9 rounded-full border border-card-border px-2.5 py-1 text-xs font-bold text-foreground hover:bg-foreground/5"
                    >
                      {isFav ? "★" : "☆"}
                    </button>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-foreground/75">{symbol.meaning}</p>
                  <p className="mt-2 rounded-xl bg-card p-3 text-xs font-semibold text-foreground">
                    Think about it: {symbol.question}
                  </p>
                </div>
                <div className="mt-3">
                  <SpeakButton text={`${symbol.name}. ${symbol.title}. ${symbol.meaning}`} label="Listen" className="mt-0" />
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground/75">
          <span>
            Showing {total === 0 ? 0 : (safePage - 1) * SYMBOLS_PER_PAGE + 1}–
            {Math.min(safePage * SYMBOLS_PER_PAGE, total)} of {total.toLocaleString()} symbols
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-9 rounded-lg border border-card-border bg-background px-3 py-1 font-bold text-foreground disabled:opacity-40"
            >
              ◀ Prev
            </button>
            <span>
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-9 rounded-lg border border-card-border bg-background px-3 py-1 font-bold text-foreground disabled:opacity-40"
            >
              Next ▶
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
