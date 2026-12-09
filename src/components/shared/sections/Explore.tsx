"use client";

import { motion } from "motion/react";
import { Award, BookOpen, Bot, FlaskConical, Flame, Sigma, Sparkles } from "lucide-react";

const SUBJECTS = [
  {
    icon: BookOpen,
    title: "Literacy & language",
    text: "Phonics, reading, spelling and storytelling that grow with your child.",
    accent: "from-ember-coral to-ember-peach",
    tint: "bg-ember-coral/10",
  },
  {
    icon: Sigma,
    title: "Maths & problem solving",
    text: "Number sense, patterns, shapes and everyday maths made visual.",
    accent: "from-ember-plum to-ember-coral",
    tint: "bg-ember-plum/10",
  },
  {
    icon: FlaskConical,
    title: "Science & discovery",
    text: "Safe experiments, observation and curiosity-led exploration.",
    accent: "from-ember-indigo to-ember-plum",
    tint: "bg-ember-indigo/10",
  },
  {
    icon: Bot,
    title: "AI learning buddy",
    text: "A friendly tutor for hints and practice — with parent controls.",
    accent: "from-ember-peach to-ember-coral",
    tint: "bg-ember-peach/15",
  },
];

const REWARDS = [
  { icon: Sparkles, label: "XP for every lesson" },
  { icon: Flame, label: "Daily learning streaks" },
  { icon: Award, label: "Printable certificates" },
];

export function Explore() {
  return (
    <section id="explore" className="relative scroll-mt-20 px-5 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-panel-border bg-ember-panel px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-accent shadow-sm">
            What kids explore
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ember-ink sm:text-4xl">
            One playful place for big ideas
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Four learning worlds, matched to your child’s age and paced for confidence.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUBJECTS.map((subject, index) => (
            <motion.div
              key={subject.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: index * 0.07, ease: "easeOut" }}
              className={`group rounded-3xl border border-ember-panel-border ${subject.tint} p-6 shadow-sm transition-transform duration-300 hover:-translate-y-1`}
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br ${subject.accent} shadow-md`}>
                <subject.icon className="h-6 w-6 text-white" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-bold text-ember-ink">{subject.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{subject.text}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-ember-panel-border bg-ember-panel px-4 py-3 shadow-sm">
          {REWARDS.map((reward) => (
            <span key={reward.label} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <reward.icon className="h-4 w-4 text-ember-coral" aria-hidden />
              {reward.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
