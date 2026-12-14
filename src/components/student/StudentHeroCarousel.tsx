"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export type StudentSlide = {
  id: string;
  emoji: string;
  eyebrow: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  tone: "emerald" | "sky" | "violet" | "amber" | "rose";
};

const TONES: Record<StudentSlide["tone"], { card: string; badge: string; cta: string; glow: string }> = {
  emerald: {
    card: "border-emerald-400/25 bg-linear-to-br from-emerald-500/15 via-emerald-400/5 to-transparent",
    badge: "border-emerald-400/30 bg-emerald-400/10 text-emerald-600",
    cta: "bg-emerald-500 hover:bg-emerald-400 text-white",
    glow: "bg-emerald-400/25",
  },
  sky: {
    card: "border-sky-400/25 bg-linear-to-br from-sky-500/15 via-sky-400/5 to-transparent",
    badge: "border-sky-400/30 bg-sky-400/10 text-sky-600",
    cta: "bg-sky-500 hover:bg-sky-400 text-white",
    glow: "bg-sky-400/25",
  },
  violet: {
    card: "border-violet-400/25 bg-linear-to-br from-violet-500/15 via-violet-400/5 to-transparent",
    badge: "border-violet-400/30 bg-violet-400/10 text-violet-500",
    cta: "bg-violet-500 hover:bg-violet-400 text-white",
    glow: "bg-violet-400/25",
  },
  amber: {
    card: "border-amber-400/25 bg-linear-to-br from-amber-500/15 via-amber-400/5 to-transparent",
    badge: "border-amber-400/30 bg-amber-400/10 text-amber-600",
    cta: "bg-amber-500 hover:bg-amber-400 text-white",
    glow: "bg-amber-400/25",
  },
  rose: {
    card: "border-rose-400/30 bg-linear-to-br from-rose-500/18 via-rose-400/6 to-transparent",
    badge: "border-rose-400/30 bg-rose-400/10 text-rose-600",
    cta: "bg-rose-500 hover:bg-rose-400 text-white",
    glow: "bg-rose-400/25",
  },
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Swipeable highlights reel for the student dashboard: auto-advances, pauses on touch. */
export function StudentHeroCarousel({ slides }: { slides: StudentSlide[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback((next: number) => {
    const track = trackRef.current;
    const slide = track?.children[next] as HTMLElement | undefined;
    if (!track || !slide) return;
    track.scrollTo({ left: slide.offsetLeft, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    setIndex(next);
  }, []);

  // Autoplay only while the reel is untouched, the tab is visible, and the
  // visitor has not asked for reduced motion.
  useEffect(() => {
    if (slides.length < 2) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => query.matches;
    const timer = window.setInterval(() => {
      if (paused || document.hidden || reduced()) return;
      goTo((index + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [goTo, index, paused, slides.length]);

  // Keep the dots in sync when the learner swipes the track directly.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    function handleScroll() {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const current = trackRef.current;
        if (!current) return;
        const nearest = Array.from(current.children).reduce(
          (best, child, i) => {
            const distance = Math.abs((child as HTMLElement).offsetLeft - current.scrollLeft);
            return distance < best.distance ? { index: i, distance } : best;
          },
          { index: 0, distance: Number.POSITIVE_INFINITY },
        );
        setIndex(nearest.index);
      });
    }
    track.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      track.removeEventListener("scroll", handleScroll);
    };
  }, []);

  if (slides.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights for you"
      className="relative isolate z-0 overflow-hidden rounded-3xl border border-foreground/12 bg-foreground/[0.03] p-2.5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-4"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        className="student-carousel relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain"
      >
        {slides.map((slide, i) => {
          const tone = TONES[slide.tone];
          const active = i === index;
          return (
            <article
              key={slide.id}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${slides.length}`}
              className={`relative w-full shrink-0 snap-center overflow-hidden rounded-2xl border p-3.5 sm:p-5 ${tone.card} ${
                active ? "opacity-100" : "opacity-80"
              }`}
            >
              <span aria-hidden className={`pointer-events-none absolute -right-8 -top-10 size-32 rounded-full blur-3xl ${tone.glow}`} />
              <div className="relative flex items-start gap-2.5 sm:gap-3">
                <span className="student-slide-emoji flex size-10 shrink-0 items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 text-xl sm:size-12 sm:text-2xl" aria-hidden>
                  {slide.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${tone.badge}`}>
                    {slide.eyebrow}
                  </span>
                  <h2 className="mt-1.5 text-base font-bold leading-snug text-foreground sm:mt-2 sm:text-xl">{slide.title}</h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground/60 sm:line-clamp-3 sm:text-sm">{slide.description}</p>
                  <Link
                    href={slide.href}
                    data-student-sound="tap"
                    className={`group mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-lg shadow-black/20 transition hover:-translate-y-0.5 active:scale-95 sm:mt-3 sm:px-4 sm:py-2 ${tone.cta}`}
                  >
                    {slide.cta}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="relative z-10 mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-1 sm:mt-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5" role="tablist" aria-label="Choose a highlight">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={slide.eyebrow}
              data-student-sound="tap"
              onClick={() => goTo(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === index ? "w-6 bg-primary" : "w-2 bg-foreground/20 hover:bg-foreground/35"
              }`}
            />
          ))}
        </div>
        {slides.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <span className="mr-1 text-[10px] font-semibold tabular-nums text-foreground/40">
              {index + 1}/{slides.length}
            </span>
            <button
              type="button"
              onClick={() => goTo((index - 1 + slides.length) % slides.length)}
              aria-label="Previous highlight"
              className="inline-flex size-7 items-center justify-center rounded-full border border-foreground/10 text-foreground/60 transition hover:bg-foreground/10 active:scale-90"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => goTo((index + 1) % slides.length)}
              aria-label="Next highlight"
              className="inline-flex size-7 items-center justify-center rounded-full border border-foreground/10 text-foreground/60 transition hover:bg-foreground/10 active:scale-90"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
