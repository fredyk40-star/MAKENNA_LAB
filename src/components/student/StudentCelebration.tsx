"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Sparkles, Star, Trophy, X } from "lucide-react";

import { playStudentSound } from "@/lib/student/sound";

const CONFETTI_COLORS = ["#34d399", "#38bdf8", "#fbbf24", "#f472b6", "#a78bfa", "#fb923c"];

type Badge = { code: string; title: string };

/**
 * Full-screen reward moment: confetti, a bouncing badge and a chime. Only the
 * caller decides when it is earned (a graded quiz, a newly unlocked badge), so
 * it never fires for routine navigation.
 */
export function StudentCelebration({
  open,
  title,
  subtitle,
  emoji = "🏆",
  badges = [],
  xp = 0,
  stars = 0,
  onClose,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  emoji?: string;
  badges?: Badge[];
  xp?: number;
  stars?: number;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    playStudentSound("success");
    if (badges.length > 0) {
      const timer = window.setTimeout(() => playStudentSound("notify"), 450);
      return () => window.clearTimeout(timer);
    }
  }, [open, badges.length]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center overflow-hidden bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: 42 }).map((_, i) => (
          <span
            key={i}
            className="student-confetti-piece"
            style={
              {
                left: `${(i * 37) % 100}%`,
                backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${(i % 9) * 0.11}s`,
                animationDuration: `${2.4 + (i % 5) * 0.3}s`,
                width: i % 3 === 0 ? "6px" : "9px",
                height: i % 3 === 0 ? "10px" : "15px",
                "--drift": `${((i % 7) - 3) * 26}px`,
                "--spin": `${(i % 2 === 0 ? 1 : -1) * (540 + (i % 4) * 180)}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div
        className="student-celebrate-card relative w-full max-w-md overflow-hidden rounded-3xl border border-emerald-400/30 bg-surface p-6 text-center shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <span aria-hidden className="pointer-events-none absolute -left-10 -top-12 size-40 rounded-full bg-emerald-400/20 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-14 -right-8 size-44 rounded-full bg-amber-400/20 blur-3xl" />

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close celebration"
          className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full border border-card-border bg-card/80 text-foreground/60 transition hover:bg-foreground/10 hover:text-foreground active:scale-90"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="relative mx-auto flex size-24 items-center justify-center">
          <span aria-hidden className="student-ring-burst absolute inset-0 rounded-full border-4 border-emerald-400/40" />
          <span aria-hidden className="student-badge-bounce flex size-20 items-center justify-center rounded-3xl bg-linear-to-br from-emerald-400 to-teal-600 text-4xl shadow-lg shadow-emerald-900/30">
            {emoji}
          </span>
        </div>

        <h2 className="relative mt-5 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h2>
        {subtitle && <p className="relative mt-2 text-sm leading-relaxed text-foreground/60">{subtitle}</p>}

        {(xp > 0 || stars > 0) && (
          <div className="relative mt-4 flex flex-wrap items-center justify-center gap-2">
            {xp > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1.5 text-sm font-bold text-emerald-600">
                <Sparkles className="size-4" aria-hidden /> +{xp} XP
              </span>
            )}
            {stars > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1.5 text-sm font-bold text-amber-600">
                <Star className="size-4" aria-hidden /> +{stars}
              </span>
            )}
          </div>
        )}

        {badges.length > 0 && (
          <ul className="relative mt-4 space-y-2 text-left">
            {badges.map((badge) => (
              <li
                key={badge.code}
                className="flex items-center gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-sm font-semibold text-amber-700 dark:text-amber-300"
              >
                <Trophy className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0">New badge: {badge.title}</span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={onClose}
          className="relative mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-teal-600 px-6 text-base font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:-translate-y-0.5 hover:from-emerald-400 hover:to-teal-500 active:scale-95"
        >
          <Sparkles className="size-5" aria-hidden /> Keep going!
        </button>
      </div>
    </div>
  );
}
