"use client";

import { motion } from "motion/react";
import { Check, Brain, Rocket, GraduationCap } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { ScienceLab } from "@/components/shared/illustrations/ScienceLab";

const POINTS = [
  {
    icon: Rocket,
    title: "Ages 5–15 learning environments",
    text: "Three curated environments that grow with your child.",
  },
  {
    icon: Brain,
    title: "AI tutor for every child",
    text: "A friendly AI companion adapts lessons to each learner.",
  },
  {
    icon: GraduationCap,
    title: "Ghana curriculum aligned",
    text: "Play-based content mapped to national learning goals.",
  },
];

export function About() {
  return (
    <section id="about" className="relative bg-amber-50/70 px-6 py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="order-2 lg:order-1"
        >
          <SectionHeading
            eyebrow="About"
            title="A laboratory for curious young minds"
            description="MAKENNA LAB turns early education into an adventure. Children experiment, solve problems and create — while parents stay in control."
          />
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
            <ScienceLab className="relative h-auto w-full" />
          </div>
        </motion.div>
      </div>

      <div className="mx-auto mt-16 grid max-w-7xl gap-6 md:grid-cols-3">
        {POINTS.map((point) => (
          <motion.div
            key={point.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-500">
              <point.icon className="h-6 w-6 text-foreground" aria-hidden />
            </span>
            <h3 className="mt-5 text-xl font-bold text-foreground">{point.title}</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{point.text}</p>
          </motion.div>
        ))}
      </div>

      <div className="mx-auto mt-12 flex max-w-7xl items-center justify-center gap-2 text-sm text-muted-foreground">
        <Check className="h-4 w-4 text-emerald-600" aria-hidden />
        <span>No prior school experience required — playful onboarding for absolute beginners.</span>
      </div>
    </section>
  );
}
