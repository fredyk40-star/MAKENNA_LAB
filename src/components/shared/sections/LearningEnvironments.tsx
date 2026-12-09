"use client";

import { motion } from "motion/react";
import { Rocket, Compass, Atom } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const ENVIRONMENTS = [
  {
    icon: Rocket,
    ageRange: "Ages 5–7",
    title: "Little Explorers",
    description:
      "Sensory play, early letters and numbers through stories, songs and safe experiments.",
  },
  {
    icon: Compass,
    ageRange: "Ages 8–11",
    title: "Young Discoverers",
    description:
      "Foundational maths, reading and science adventures with guided experiments.",
  },
  {
    icon: Atom,
    ageRange: "Ages 12–15",
    title: "Future Innovators",
    description:
      "Advanced maths, coding, robotics and real-world science challenges.",
  },
];

export function LearningEnvironments() {
  return (
    <section id="learning" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Learning Environments"
          title="Three worlds of learning"
          description="Every child starts somewhere — and every environment grows with them."
        />

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {ENVIRONMENTS.map((environment, index) => (
            <motion.article
              key={environment.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="group rounded-3xl border border-card-border bg-card/80 p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl transition-colors hover:border-emerald-400/40"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-cyan-400 shadow-lg shadow-emerald-500/30 transition-transform group-hover:scale-105">
                <environment.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <span className="mt-6 inline-flex rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 dark:text-emerald-300">
                {environment.ageRange}
              </span>
              <h3 className="mt-4 text-2xl font-bold text-foreground">{environment.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{environment.description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
