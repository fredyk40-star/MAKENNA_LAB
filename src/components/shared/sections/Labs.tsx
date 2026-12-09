"use client";

import { motion } from "motion/react";
import { Sigma, FlaskConical, BookOpen, Code2, Palette, Trophy } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const LABS = [
  {
    icon: Sigma,
    title: "Mathematics Lab",
    description:
      "Counting, number operations and early algebra through interactive experiments.",
  },
  {
    icon: FlaskConical,
    title: "Science Lab",
    description:
      "Experiments in nature, space and simple physics made safe and exciting.",
  },
  {
    icon: BookOpen,
    title: "Reading Lab",
    description:
      "Phonics, sight words and story reading with friendly, instant feedback.",
  },
  {
    icon: Code2,
    title: "Coding Lab",
    description:
      "Block-based and beginner coding puzzles guided by a lovable robot mentor.",
  },
  {
    icon: Palette,
    title: "Creative Lab",
    description:
      "Drawing, music and storytelling projects that spark imagination.",
  },
  {
    icon: Trophy,
    title: "Quiz Arena",
    description:
      "Battles and challenges that reward curiosity, effort and mastery.",
  },
];

export function Labs() {
  return (
    <section id="labs" className="relative bg-sky-50/70 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Learning Laboratories"
          title="Pick a lab, start experimenting"
          description="Each lab pairs playful activities with real learning outcomes."
        />

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {LABS.map((lab, index) => (
            <motion.article
              key={lab.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.06, ease: "easeOut" }}
              className="group rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl transition-colors hover:border-cyan-400/40"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-cyan-400 to-blue-500 shadow-lg shadow-cyan-500/30 transition-transform group-hover:scale-105">
                <lab.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{lab.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{lab.description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
