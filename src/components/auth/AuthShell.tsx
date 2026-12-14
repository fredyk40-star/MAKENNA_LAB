"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, ShieldCheck, Sparkles } from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";
import { LiquidBackdrop } from "@/components/auth/LiquidBackdrop";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  transitionKey?: string;
  variant?: "classic" | "liquid";
  /** Which column holds the form on large screens. The illustration takes the other side. */
  formSide?: "left" | "right";
  /** Rendered above the card heading, e.g. the sign-in / register switch. */
  headerSlot?: ReactNode;
};

const ILLUSTRATION_ALT =
  "Illustration of a boy with a backpack holding a book next to a girl reading, under the headline “For an improved learning and teaching experience”.";

/**
 * A deterministic wavy vertical band. Two phases of the same band are
 * interpolated by Motion, which gives the auth seam a slow organic morph while
 * keeping the markup identical on the server and the client.
 */
function wavyBand(phase: number) {
  const steps = 26;
  const left: string[] = [];
  const right: string[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const y = (1000 / steps) * index;
    const leftX = 38 + Math.sin(index / 3.1 + phase) * 26;
    const rightX = 82 + Math.sin(index / 3.1 + phase + 1.15) * 26;
    left.push(`${leftX.toFixed(1)} ${y.toFixed(1)}`);
    right.push(`${rightX.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M${left.join(" L")} L${right.reverse().join(" L")} Z`;
}

const DIVIDER_SHAPES = [wavyBand(0), wavyBand(1.7), wavyBand(3.3), wavyBand(0)];

/**
 * The organic seam that separates the illustration from the form on desktop.
 * Its fill is emerald glass so it reads as liquid flowing between the two
 * panels rather than as a hard divider line.
 */
function LiquidSeam() {
  const reducedMotion = useReducedMotion();
  const gradientId = `auth-seam-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-20 -translate-x-1/2 lg:block"
    >
      <svg viewBox="0 0 120 1000" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#052e22" stopOpacity="0.05" />
            <stop offset="26%" stopColor="#0f766e" stopOpacity="0.34" />
            <stop offset="58%" stopColor="#10b981" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#052e22" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <motion.path
          fill={`url(#${gradientId})`}
          animate={reducedMotion ? undefined : { d: DIVIDER_SHAPES }}
          transition={
            reducedMotion
              ? undefined
              : { duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }
          }
          d={DIVIDER_SHAPES[0]}
        />
      </svg>
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-linear-to-b from-transparent via-emerald-200/25 to-transparent" />
    </div>
  );
}

/** The illustration half of the liquid layout. Uses the project's own asset. */
function LiquidIllustration() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden bg-[linear-gradient(180deg,#fdf7f2_0%,#fdf6f1_58%,#edeaf7_100%)] px-5 py-6 sm:gap-5 sm:px-8 sm:py-8">
      <span
        aria-hidden
        className="pointer-events-none absolute -left-14 top-1/4 size-56 rounded-full bg-emerald-300/25 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 bottom-0 size-56 rounded-full bg-teal-400/20 blur-3xl"
      />

      <div className="relative flex w-full max-w-sm items-center justify-between text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-emerald-950/55">
        <span>Makenna Lab</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[0.55rem] tracking-[0.12em] text-emerald-900/70 ring-1 ring-emerald-900/10">
          <ShieldCheck className="size-3" aria-hidden /> Safe learning
        </span>
      </div>

      <div className="relative w-full max-w-[15rem] sm:max-w-[19rem] lg:max-w-[26rem]">
        <Image
          src="/liquid.jpg"
          alt={ILLUSTRATION_ALT}
          width={546}
          height={500}
          priority
          sizes="(max-width: 640px) 15rem, (max-width: 1024px) 19rem, 26rem"
          className="h-auto w-full select-none rounded-[1.4rem] object-contain"
        />
        {/* The asset ends in a decorative light strip; fade it into the panel so
            the illustration reads as part of the page rather than a pasted card. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-[1.4rem] bg-linear-to-t from-[#f1eef8] via-[#f1eef8]/70 to-transparent"
        />
      </div>

      <p className="relative inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 text-xs font-medium text-emerald-950/75 shadow-sm ring-1 ring-emerald-900/10 backdrop-blur">
        <BookOpen className="size-3.5" aria-hidden /> Learning that feels like play
      </p>
    </div>
  );
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  wide = false,
  transitionKey,
  variant = "classic",
  formSide = "right",
  headerSlot,
}: AuthShellProps) {
  const previousTransitionKey = useRef(transitionKey);
  const [sweepKey, setSweepKey] = useState(0);

  const isLiquid = variant === "liquid";

  useEffect(() => {
    if (previousTransitionKey.current === transitionKey) return;
    previousTransitionKey.current = transitionKey;
    setSweepKey((current) => current + 1);
  }, [transitionKey]);

  const illustrationOrder = formSide === "left" ? "lg:order-2" : "lg:order-1";
  const formOrder = formSide === "left" ? "lg:order-1" : "lg:order-2";
  const formEnterClass =
    formSide === "left" ? "auth-form-enter-left" : "auth-form-enter-right";

  const legalFooter = (
    <p className="mt-4 border-t border-foreground/10 pt-4 text-center text-xs text-foreground/45 sm:mt-6 sm:pt-6">
      By continuing you agree to MAKENNA LAB&apos;s{" "}
      <Link href="/terms" className="text-emerald-600 hover:underline">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="text-emerald-600 hover:underline">
        Privacy Policy
      </Link>
      .
    </p>
  );

  return (
    <div
      data-auth-variant={isLiquid ? "liquid" : "classic"}
      className={
        isLiquid
          ? "auth-liquid relative flex min-h-dvh flex-col overflow-hidden pt-[var(--makenna-safe-top)] text-foreground"
          : "flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground"
      }
    >
      {isLiquid && <LiquidBackdrop />}
      <Navbar />
      <main
        className={
          isLiquid
            ? "relative z-10 flex flex-1 items-start justify-center px-3 pb-8 pt-20 sm:items-center sm:px-6 sm:pb-16 sm:pt-28 lg:pb-20 lg:pt-32"
            : "relative flex flex-1 items-start justify-center px-6 pb-24 pt-32 sm:pt-36"
        }
      >
        {!isLiquid && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[720px] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]"
          />
        )}

        {isLiquid ? (
          <section
            className={`auth-stage relative w-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.055] shadow-[0_24px_70px_-28px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl sm:rounded-[2rem] sm:shadow-[0_40px_120px_-32px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.16)] ${
              wide ? "max-w-7xl" : "max-w-6xl"
            }`}
          >
            <LiquidSeam />

            <div className="grid lg:grid-cols-2">
              <div className={`relative hidden order-1 lg:flex ${illustrationOrder}`}>
                <LiquidIllustration />
              </div>

              <div
                className={`relative order-2 flex w-full flex-col justify-center px-4 py-5 sm:px-8 sm:py-8 lg:px-12 lg:py-12 ${formOrder} ${formEnterClass}`}
              >
                {/* A single liquid sweep plays when the panel changes mode or
                    route, revealing the form underneath. Decorative only. The
                    key sits on the overlay, never on the form, so typed values
                    survive a Parent↔Child switch. */}
                <span
                  key={`sweep-${sweepKey}`}
                  aria-hidden
                  className="auth-sweep pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[2rem]"
                >
                  <span className="auth-sweep-blob absolute inset-y-[-25%] left-0 w-[150%]" />
                </span>

                <div className="relative">
                  {headerSlot}

                  <div className="mb-4 flex flex-col items-start text-left sm:mb-6">
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/25 bg-emerald-300/12 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100">
                      <Sparkles className="size-3.5" aria-hidden /> {eyebrow}
                    </span>
                    <h1 className="mt-3 text-balance text-2xl font-bold tracking-tight sm:mt-4 sm:text-3xl lg:text-4xl">
                      {title}
                    </h1>
                    {description && (
                      <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground/65">
                        {description}
                      </p>
                    )}
                  </div>

                  {children}

                  {legalFooter}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section
            className={`relative w-full overflow-hidden rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10 ${
              wide ? "max-w-3xl" : "max-w-lg"
            }`}
          >
            <div className="relative">
              {headerSlot}

              <div className="mb-6 flex flex-col items-center text-center">
                <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
                  <Sparkles className="size-3.5" aria-hidden /> {eyebrow}
                </span>
                <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
                {description && (
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground/60">
                    {description}
                  </p>
                )}
              </div>

              {children}

              {legalFooter}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
