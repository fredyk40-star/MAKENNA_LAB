"use client";

import { motion } from "motion/react";
import { BookOpenCheck, MousePointerClick, Trophy } from "lucide-react";

const STEPS = [
  {
    icon: MousePointerClick,
    step: "01",
    title: "Create child profiles",
    text: "Parents create a child profile and get a friendly username and PIN for safe sign-in.",
  },
  {
    icon: BookOpenCheck,
    step: "02",
    title: "Learn, practice, check",
    text: "Children follow age-matched lessons with examples and quick checks, then practice with quizzes and games.",
  },
  {
    icon: Trophy,
    step: "03",
    title: "See progress and earn milestones",
    text: "XP, streaks, and printable certificates show real progress that parents can follow.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative bg-emerald-50/40 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-card/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 backdrop-blur-md">
            How It Works
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            From curious to confident
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Three simple steps stand between your child and a lifelong love of
            learning.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="relative rounded-3xl border border-card-border bg-card/80 p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl"
            >
              <span className="text-5xl font-extrabold bg-linear-to-r from-emerald-600 to-sky-500 bg-clip-text text-transparent">
                {step.step}
              </span>
              <span className="mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-cyan-400">
                <step.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{step.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
