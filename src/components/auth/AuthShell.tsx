"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";


type AuthShellProps = {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  transitionKey?: string;
};

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  wide = false,
  transitionKey,
}: AuthShellProps) {
  const reducedMotion = useReducedMotion();
  const previousTransitionKey = useRef(transitionKey);
  const [curtainKey, setCurtainKey] = useState(0);

  useEffect(() => {
    if (previousTransitionKey.current === transitionKey) return;
    previousTransitionKey.current = transitionKey;
    setCurtainKey((current) => current + 1);
  }, [transitionKey]);

  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar />
      <main className="relative flex flex-1 items-start justify-center px-6 pb-24 pt-32 sm:pt-36">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[720px] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]"
        />
        {/* `initial={false}` keeps the form readable before hydration: auth pages
            must never render invisible while JavaScript is still loading. */}
        <motion.section
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className={`relative w-full overflow-hidden ${wide ? "max-w-3xl" : "max-w-lg"} rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10`}
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
              <Sparkles className="size-3.5" /> {eyebrow}
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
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
                className="absolute inset-y-0 left-0 w-1/2 border-r border-card-border bg-linear-to-br from-emerald-500 via-teal-500 to-indigo-600 shadow-[0_0_70px_rgba(52,211,153,0.3)]"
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
                className="absolute inset-y-0 right-0 w-1/2 border-l border-card-border bg-linear-to-bl from-indigo-600 via-teal-500 to-emerald-500 shadow-[0_0_70px_rgba(99,102,241,0.3)]"
              />
              <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_24px_rgba(255,255,255,0.8)]" />
            </div>
          )}
        </motion.section>
      </main>
    </div>
  );
}
