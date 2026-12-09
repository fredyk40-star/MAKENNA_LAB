"use client";

import { motion } from "motion/react";
import { BookOpenCheck, MousePointerClick, Trophy } from "lucide-react";

const STEPS = [
  {
    icon: MousePointerClick,
    step: "01",
    title: "Create a child profile",
    text: "Parents set up a friendly username and PIN for safe, independent sign-in.",
    accent: "from-ember-coral to-ember-peach",
  },
  {
    icon: BookOpenCheck,
    step: "02",
    title: "Learn by exploring",
    text: "Age-matched lessons, quizzes, games and an AI tutor turn practice into play.",
    accent: "from-ember-plum to-ember-coral",
  },
  {
    icon: Trophy,
    step: "03",
    title: "Celebrate progress",
    text: "XP, streaks and printable certificates show real growth parents can follow.",
    accent: "from-ember-indigo to-ember-plum",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-20 bg-ember-peach/10 px-5 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-panel-border bg-ember-panel px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-accent shadow-sm">
            How it works
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ember-ink sm:text-4xl">
            From curious to confident
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Three simple steps stand between your child and a lifelong love of learning.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: index * 0.08, ease: "easeOut" }}
              className="relative rounded-3xl border border-ember-panel-border bg-ember-panel p-6 shadow-lg shadow-black/5 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br ${step.accent} shadow-md`}>
                  <step.icon className="h-6 w-6 text-white" aria-hidden />
                </span>
                <span className="bg-linear-to-r from-ember-coral to-ember-plum bg-clip-text text-4xl font-extrabold text-transparent">
                  {step.step}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-ember-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
