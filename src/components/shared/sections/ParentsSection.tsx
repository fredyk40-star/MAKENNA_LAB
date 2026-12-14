"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, Award, Check, Flame, LockKeyhole, ShieldCheck, SlidersHorizontal, Sparkles, TrendingUp } from "lucide-react";
import { reportMarketingEvent } from "@/lib/telemetry/client";

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Safe, parent-managed accounts",
    text: "Children sign in with a friendly username and PIN — no personal email needed.",
  },
  {
    icon: SlidersHorizontal,
    title: "Controls that fit your family",
    text: "Enable or pause lessons, quizzes, games and the AI tutor for each child.",
  },
  {
    icon: LockKeyhole,
    title: "Age-appropriate by design",
    text: "Content stays matched to your child’s age, level and learning goals.",
  },
  {
    icon: TrendingUp,
    title: "Progress you can actually see",
    text: "Follow completed lessons, quiz scores, XP, streaks and certificates.",
  },
];

export function ParentsSection() {
  return (
    <section id="parents" className="relative scroll-mt-20 overflow-hidden bg-ember-plum/5 px-5 py-16 sm:px-6 sm:py-20">
      <div aria-hidden className="pointer-events-none absolute -right-20 top-10 h-72 w-72 rounded-full bg-ember-coral/10 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-panel-border bg-ember-panel px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-accent shadow-sm">
            For parents
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ember-ink sm:text-4xl">
            Stay close to the learning, not every click.
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            You get a clear view of progress and simple controls — while your child
            gets room to explore safely.
          </p>

          <ul className="mt-7 space-y-4">
            {BENEFITS.map((benefit) => (
              <li key={benefit.title} className="flex gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ember-panel text-ember-coral shadow-sm">
                  <benefit.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold text-ember-ink">{benefit.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{benefit.text}</p>
                </div>
              </li>
            ))}
          </ul>

          <Link
            href="/register"
            onClick={() => reportMarketingEvent("cta_click", "parent_signup")}
            className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-ember-coral px-6 text-sm font-semibold text-white shadow-lg shadow-ember-coral/25 transition-colors hover:bg-ember-plum"
          >
            Create a parent account
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55, delay: 0.1, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-md"
        >
          <div className="rounded-3xl border border-ember-panel-border bg-ember-panel p-5 shadow-2xl shadow-black/10 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-ember-accent">Parent view</p>
                <p className="mt-1 text-xl font-bold text-ember-ink">Sample learner week</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ember-coral/10 px-2.5 py-1 text-xs font-semibold text-ember-accent">
                <span className="size-1.5 rounded-full bg-ember-coral" />
                Preview
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-ember-coral/10 p-4">
                <div className="flex items-center gap-2 text-ember-coral">
                  <Sparkles className="h-4 w-4" aria-hidden />
                  <p className="text-xs font-semibold uppercase tracking-wide">XP</p>
                </div>
                <p className="mt-1 text-2xl font-extrabold text-ember-ink">1,240</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full w-3/4 rounded-full bg-linear-to-r from-ember-coral to-ember-peach" />
                </div>
              </div>
              <div className="rounded-2xl bg-ember-plum/10 p-4">
                <div className="flex items-center gap-2 text-ember-accent">
                  <Award className="h-4 w-4" aria-hidden />
                  <p className="text-xs font-semibold uppercase tracking-wide">Quiz avg</p>
                </div>
                <p className="mt-1 text-2xl font-extrabold text-ember-ink">87%</p>
                <p className="mt-2 text-xs font-medium text-muted-foreground">Up 6% this week</p>
              </div>
            </div>

            <div className="mt-3 space-y-2.5 rounded-2xl border border-ember-panel-border p-4">
              {[
                { label: "Lessons completed", value: "8", icon: Check },
                { label: "Learning streak", value: "6 days", icon: Flame },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ember-peach/20 text-ember-accent">
                    <row.icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm text-muted-foreground">{row.label}</span>
                  <span className="text-sm font-bold text-ember-ink">{row.value}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-ember-indigo px-4 py-3 text-sm font-medium text-white">
              <Award className="h-4 w-4 text-ember-peach" aria-hidden />
              New certificate unlocked
            </div>
          </div>

          <div className="absolute -bottom-3 -left-3 flex items-center gap-2 rounded-2xl border border-ember-panel-border bg-ember-panel px-3.5 py-2.5 shadow-lg">
            <ShieldCheck className="h-4 w-4 text-ember-coral" aria-hidden />
            <span className="text-xs font-semibold text-ember-ink">Private by default</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
