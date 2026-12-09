"use client";

import { motion } from "motion/react";
import { ShieldCheck, SlidersHorizontal, TrendingUp } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Safe, parent-managed accounts",
    text: "Parents create child profiles with a username and PIN. Learning access is tied to consent and age-appropriate content.",
  },
  {
    icon: SlidersHorizontal,
    title: "Controls that fit your family",
    text: "Turn lessons, quizzes, games, or the AI tutor on or off for each child from the parent side.",
  },
  {
    icon: TrendingUp,
    title: "Progress you can see",
    text: "Track completed lessons, quiz scores, XP, streaks, and earned certificates as your child learns.",
  },
];

export function ParentBenefits() {
  return (
    <section id="parents" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Parent Benefits"
          title="Everything you need to guide learning"
          description="Tools that keep parents informed and in control without hovering over every click."
        />

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {BENEFITS.map((benefit, index) => (
            <motion.div
              key={benefit.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-cyan-400 to-blue-500">
                <benefit.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{benefit.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{benefit.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
