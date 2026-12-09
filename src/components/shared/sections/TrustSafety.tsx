"use client";

import { motion } from "motion/react";
import { Bot, LockKeyhole, ShieldCheck, UserCheck } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const POINTS = [
  {
    icon: UserCheck,
    title: "Built for parents and children",
    text: "Parents create and manage child profiles. Children sign in with their own username and PIN.",
  },
  {
    icon: ShieldCheck,
    title: "Age-appropriate learning",
    text: "Lessons and activities are matched to the child’s age and learning level, so content stays relevant.",
  },
  {
    icon: LockKeyhole,
    title: "You control access",
    text: "Parents can enable or disable lessons, quizzes, games, and the AI tutor for each child.",
  },
  {
    icon: Bot,
    title: "Safe AI support",
    text: "The AI tutor is designed for learning help with child-safety controls and parent-managed access.",
  },
];

export function TrustSafety() {
  return (
    <section id="safety" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Trust & Safety"
          title="Safe by design for young learners"
          description="MAKENNA LAB gives children a focused learning space while keeping parents in control."
        />

        <div className="mt-16 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {POINTS.map((point, index) => (
            <motion.div
              key={point.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.08, ease: "easeOut" }}
              className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-cyan-500">
                <point.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{point.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{point.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
