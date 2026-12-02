"use client";

import { storyWords } from "@/lib/stories/narration";
import type { StoryData, StoryPageData } from "@/lib/stories/types";

export type StoryDirection = "next" | "prev";

const primaryButton =
  "min-h-12 rounded-xl bg-primary px-6 font-bold text-primary-foreground shadow-sm transition hover:opacity-90 active:scale-[0.99]";
const secondaryButton =
  "min-h-12 rounded-xl border border-card-border bg-background px-6 font-bold text-foreground transition hover:bg-foreground/5 active:scale-[0.99]";

export function StoryCover({
  story,
  imageFailed,
  onImageError,
  onPlay,
  onReadMyself,
}: {
  story: StoryData;
  imageFailed: boolean;
  onImageError: () => void;
  onPlay: () => void;
  onReadMyself: () => void;
}) {
  const cover = story.pages[0];

  return (
    <div className="space-y-5 text-center">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{story.level}</p>
        <h1 className="mt-1 text-3xl font-extrabold text-foreground">{story.title}</h1>
        <p className="mt-2 text-sm font-medium text-foreground/60">
          A narrated picture book · {story.pages.length} {story.pages.length === 1 ? "page" : "pages"}
        </p>
      </header>

      <div className="story-cover-float relative mx-auto aspect-[4/3] w-full max-w-md overflow-hidden rounded-3xl border border-card-border bg-gradient-to-br from-amber-400/15 via-background to-sky-400/10 shadow-lg">
        {imageFailed || !cover ? (
          <div className="flex h-full items-center justify-center text-6xl" aria-hidden="true">
            📖
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- story assets are local files in public.
          <img
            src={cover.image}
            alt={`Cover illustration for ${story.title}`}
            className="h-full w-full object-contain p-4"
            onError={onImageError}
          />
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1 text-xs font-bold text-amber-900 shadow-sm">
          ✨ Story Time
        </span>
      </div>

      <div className="mx-auto flex max-w-sm flex-col gap-3">
        <button type="button" onClick={onPlay} className={`${primaryButton} text-lg`}>
          ▶ Play Story
        </button>
        <button type="button" onClick={onReadMyself} className={secondaryButton}>
          Read Myself
        </button>
        <p className="text-sm text-foreground/60">
          Press play and the story will read itself to you, turning the pages on its own.
        </p>
      </div>
    </div>
  );
}

export function StoryStage({
  page,
  pageIndex,
  pageCount,
  direction,
  progress,
  activeWordIndex,
  narrating,
  imageFailed,
  title,
  onImageError,
  onReplay,
  onWordTap,
}: {
  page: StoryPageData;
  pageIndex: number;
  pageCount: number;
  direction: StoryDirection;
  progress: number;
  activeWordIndex: number | null;
  narrating: boolean;
  imageFailed: boolean;
  title: string;
  onImageError: () => void;
  onReplay: () => void;
  onWordTap: (word: string) => void;
}) {
  const words = storyWords(page.text);

  return (
    <div className="space-y-4 pb-2">
      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-6 top-3 h-full rounded-3xl border border-card-border bg-background/70"
        />
        <div
          key={`${pageIndex}-${direction}`}
          className={`relative overflow-hidden rounded-2xl border border-card-border bg-background shadow-md ${
            direction === "next" ? "story-page-next" : "story-page-prev"
          }`}
        >
          <button
            type="button"
            onClick={onReplay}
            aria-label={`Hear page ${page.pageNumber} of ${title} again`}
            className="block w-full cursor-pointer"
          >
            <span className="block aspect-[4/3] w-full overflow-hidden sm:aspect-[16/10]">
              {imageFailed ? (
                <span role="status" className="flex h-full items-center justify-center px-4 text-center text-sm text-foreground/65">
                  This story picture could not be loaded.
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- story assets are local files in public.
                <img
                  src={page.image}
                  alt={`Illustration for page ${page.pageNumber} of ${title}`}
                  className="story-ken-burns h-full w-full object-contain"
                  onError={onImageError}
                />
              )}
            </span>
          </button>

          <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-sm">
            {pageIndex + 1} / {pageCount}
          </span>

          <div className="h-1.5 w-full bg-foreground/10">
            <div
              className={`h-full rounded-r-full bg-amber-500 transition-[width] duration-150 ease-linear ${
                narrating ? "opacity-100" : "opacity-0"
              }`}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Story words. Tap a word to hear it."
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xl font-medium leading-relaxed text-foreground sm:text-2xl"
      >
        {words.map((word, index) => {
          const isActive = activeWordIndex === index;
          return (
            <button
              key={`${word}-${index}`}
              type="button"
              onClick={() => onWordTap(word)}
              aria-current={isActive ? "true" : undefined}
              className={`rounded-lg px-0.5 py-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? "bg-amber-300 text-amber-950 shadow-sm"
                  : "text-foreground hover:bg-primary/10 hover:text-primary"
              }`}
            >
              {word}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: pageCount }, (_, dotIndex) => {
          const isCurrent = dotIndex === pageIndex;
          return (
            <span
              key={dotIndex}
              className={`h-2 rounded-full transition-all duration-300 ${
                isCurrent ? "story-dot-pop w-5 bg-primary" : "w-2 bg-foreground/20"
              }`}
            />
          );
        })}
      </div>

      <p className="text-center text-xs text-foreground/50">
        Tap the picture to hear this page again, or tap any word to hear it on its own.
      </p>
    </div>
  );
}

export function StoryEnd({
  story,
  onTakeQuiz,
  onReadAgain,
  onBackToCover,
}: {
  story: StoryData;
  onTakeQuiz: () => void;
  onReadAgain: () => void;
  onBackToCover: () => void;
}) {
  return (
    <div className="space-y-4 text-center">
      <div className="story-end-pop mx-auto max-w-md space-y-4 rounded-3xl border border-card-border bg-gradient-to-br from-amber-400/15 via-card to-emerald-400/10 p-7 shadow-lg sm:p-8">
        <div className="text-5xl" aria-hidden="true">
          🌟
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">The End</p>
        <h2 className="text-2xl font-extrabold text-foreground">You finished {story.title}!</h2>
        <p className="text-sm text-foreground/65">
          What a wonderful story! Would you like to answer a few questions about it?
        </p>

        <div className="flex flex-col gap-2.5 pt-1">
          {story.questions.length > 0 ? (
            <button type="button" onClick={onTakeQuiz} className={primaryButton}>
              Take the Quiz
            </button>
          ) : null}
          <button type="button" onClick={onReadAgain} className={secondaryButton}>
            Read Again
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onBackToCover}
        className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Back to the book cover
      </button>
    </div>
  );
}
