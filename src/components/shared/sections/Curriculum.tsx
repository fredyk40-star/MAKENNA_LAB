"use client";

import { motion } from "motion/react";
import { Sigma, FlaskConical, BookOpen, Palette, Music, Globe } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const SUBJECTS = [
  {
    icon: Sigma,
    title: "Mathematics",
    description:
      "Numbers, counting, shapes and early problem solving through play.",
  },
  {
    icon: FlaskConical,
    title: "Science & STEM",
    description:
      "Curious minds exploring nature, space, physics and simple chemistry.",
  },
  {
    icon: BookOpen,
    title: "Language & Literacy",
    description:
      "Phonics, reading and storytelling that builds confident communication.",
  },
  {
    icon: Palette,
    title: "Creative Arts",
    description:
      "Drawing, music and craft projects that let children express ideas.",
  },
  {
    icon: Music,
    title: "Music & Rhythm",
    description:
      "Songs, beats and sound games that make learning joyful.",
  },
  {
    icon: Globe,
    title: "Social Studies",
    description:
      "Gentle explorations of community, culture and the world around them.",
  },
];

export function Curriculum() {
  return (
    <section id="curriculum" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Ghana Curriculum"
          title="Aligned with what children learn"
          description="Our content is mapped to the national curriculum and age-appropriate learning goals."
        />

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SUBJECTS.map((subject, index) => (
            <motion.article
              key={subject.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.06, ease: "easeOut" }}
              className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl transition-colors hover:border-emerald-400/40"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/30 transition-transform hover:scale-105">
                <subject.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{subject.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{subject.description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
