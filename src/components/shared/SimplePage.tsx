"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";


type SimplePageProps = {
  eyebrow: string;
  title: string;
  children: ReactNode;
};

export function SimplePage({ eyebrow, title, children }: SimplePageProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#050816] text-white">
      <Navbar />
      <main className="relative flex flex-1 items-center justify-center px-6 py-28">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="w-full max-w-2xl rounded-3xl border border-white/15 bg-white/5 p-10 text-center shadow-2xl backdrop-blur-xl sm:p-14"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-200 backdrop-blur-md">
            <Sparkles className="h-4 w-4" aria-hidden />
            {eyebrow}
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <div className="mt-6 text-base leading-7 text-white/70">{children}</div>
          <Link
            href="/"
            className="mt-10 inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 text-base font-semibold text-white transition-colors hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
            Back to Home
          </Link>
        </motion.div>
      </main>
    </div>
  );
}
