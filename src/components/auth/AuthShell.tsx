"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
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
  /** Rendered above the card heading, e.g. the sign-in / register switch. */
  headerSlot?: ReactNode;
};

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  wide = false,
  transitionKey,
  variant = "classic",
  headerSlot,
}: AuthShellProps) {
  const reducedMotion = useReducedMotion();
  const previousTransitionKey = useRef(transitionKey);
  const [curtainKey, setCurtainKey] = useState(0);

  const isLiquid = variant === "liquid";

  useEffect(() => {
    if (previousTransitionKey.current === transitionKey) return;
    previousTransitionKey.current = transitionKey;
    setCurtainKey((current) => current + 1);
  }, [transitionKey]);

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
            ? "relative z-10 flex flex-1 items-start justify-center px-4 pb-20 pt-28 sm:px-6 sm:pb-24 sm:pt-36"
            : "relative flex flex-1 items-start justify-center px-6 pb-24 pt-32 sm:pt-36"
        }
      >
        {!isLiquid && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[720px] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]"
          />
        )}
        {/* `initial={false}` keeps the form readable before hydration: auth pages
            must never render invisible while JavaScript is still loading. */}
        <motion.section
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className={`relative w-full overflow-hidden rounded-3xl ${
            wide ? "max-w-3xl" : "max-w-lg"
          } ${
            isLiquid
              ? "auth-glass-panel border border-white/10 bg-white/[0.055] p-5 shadow-[0_30px_90px_-24px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl sm:p-10"
              : "border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10"
          }`}
        >
          {isLiquid && (
            <>
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-white/50 to-transparent"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-28 size-64 rounded-full bg-ember-coral/20 blur-3xl"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-28 -left-20 size-64 rounded-full bg-ember-plum/25 blur-3xl"
              />
            </>
          )}

          <div className={isLiquid ? "auth-panel-enter relative" : "relative"}>
            {headerSlot}

            <div className="mb-6 flex flex-col items-center text-center">
              <span
                className={`mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] ${
                  isLiquid
                    ? "border-ember-peach/30 bg-ember-coral/15 text-ember-peach"
                    : "border-emerald-400/30 bg-emerald-400/10 text-emerald-600"
                }`}
              >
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

            <p className="mt-6 border-t border-foreground/10 pt-6 text-center text-xs text-foreground/45">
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
          </div>

          {curtainKey > 0 && (
            <div
              key={curtainKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-3xl"
            >
              <motion.div
                initial={{ x: "-105%" }}
                animate={
                  reducedMotion
                    ? { x: 0 }
                    : { x: ["-105%", "0%", "0%", "-105%"] }
                }
                transition={{
                  duration: reducedMotion ? 0.01 : 0.82,
                  times: [0, 0.42, 0.58, 1],
                  ease: "easeInOut",
                }}
                onAnimationComplete={() => {
                  setCurtainKey((current) => current === curtainKey ? 0 : current);
                }}
                className={`absolute inset-y-0 left-0 w-1/2 border-r ${
                  isLiquid
                    ? "border-white/15 bg-linear-to-br from-ember-coral via-ember-plum to-[#2b1b52] shadow-[0_0_70px_rgba(246,70,104,0.35)]"
                    : "border-card-border bg-linear-to-br from-emerald-500 via-teal-500 to-indigo-600 shadow-[0_0_70px_rgba(52,211,153,0.3)]"
                }`}
              />
              <motion.div
                initial={{ x: "105%" }}
                animate={
                  reducedMotion
                    ? { x: 0 }
                    : { x: ["105%", "0%", "0%", "105%"] }
                }
                transition={{
                  duration: reducedMotion ? 0.01 : 0.82,
                  times: [0, 0.42, 0.58, 1],
                  ease: "easeInOut",
                }}
                className={`absolute inset-y-0 right-0 w-1/2 border-l ${
                  isLiquid
                    ? "border-white/15 bg-linear-to-bl from-[#2b1b52] via-ember-plum to-ember-coral shadow-[0_0_70px_rgba(152,64,99,0.35)]"
                    : "border-card-border bg-linear-to-bl from-indigo-600 via-teal-500 to-emerald-500 shadow-[0_0_70px_rgba(99,102,241,0.3)]"
                }`}
              />
              <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_24px_rgba(255,255,255,0.8)]" />
            </div>
          )}
        </motion.section>
      </main>
    </div>
  );
}
