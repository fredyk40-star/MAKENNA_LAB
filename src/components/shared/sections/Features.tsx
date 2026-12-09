"use client";

import { motion } from "motion/react";
import { Award, Flame, Star } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const FEATURES = [
  {
    icon: Star,
    title: "XP and progress",
    text: "Children earn XP for completing lessons and learning activities, with clear progress they can see.",
  },
  {
    icon: Flame,
    title: "Streaks and challenges",
    text: "Daily goals and learning streaks keep children coming back and building steady habits.",
  },
  {
    icon: Award,
    title: "Certificates worth keeping",
    text: "Earn printable certificates with the child’s name, achievement, date, and a verification code.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative bg-amber-50/60 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Achievements"
          title="Motivation built into learning"
          description="Every lesson can move a child forward — with progress, rewards, and milestones parents can trust."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-lg shadow-emerald-900/5 backdrop-blur-xl"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-500">
                <feature.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{feature.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
