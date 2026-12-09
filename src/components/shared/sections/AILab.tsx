"use client";

import { motion } from "motion/react";
import { Brain, Check, ArrowRight } from "lucide-react";
import Link from "next/link";
import { RobotMascot } from "@/components/shared/illustrations/RobotMascot";

const POINTS = [
  "Personalized lessons that adapt to each child's pace",
  "Curriculum-aligned content reviewed before publication",
  "Safe, friendly tutoring for early readers and young scientists",
];

export function AILab() {
  return (
    <section id="ai" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="order-2 lg:order-1"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-card/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 backdrop-blur-md">
            <Brain className="h-4 w-4" aria-hidden />
            AI-Powered Learning
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Your AI learning companion
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            MAKENNA LAB&rsquo;s AI tutor helps children discover answers through
            curiosity-driven questions, then turns exploration into structured
            lessons.
          </p>

          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-emerald-500 to-cyan-400">
                  <Check className="h-4 w-4 text-foreground" aria-hidden />
                </span>
                <span className="text-sm leading-6 text-foreground/80">{point}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/register"
            className="mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-teal-500 px-6 text-base font-semibold text-white shadow-lg shadow-emerald-500/30 transition-transform hover:-translate-y-0.5"
          >
            Try the AI tutor
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="order-1 lg:order-2"
        >
          <div className="relative mx-auto max-w-md">
            <div
              aria-hidden
              className="absolute inset-0 rounded-full bg-linear-to-br from-emerald-600/40 to-cyan-400/30 blur-3xl"
            />
            <RobotMascot className="relative h-auto w-full" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
