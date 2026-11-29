"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";


type AuthShellProps = {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
};

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  wide = false,
}: AuthShellProps) {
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
          className={`relative w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10`}
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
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
            <Link href="/terms" className="text-emerald-300 hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-emerald-300 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </motion.section>
      </main>
      </div>
  );
}
