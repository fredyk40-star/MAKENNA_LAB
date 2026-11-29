"use client";

import { motion } from "motion/react";
import { Star, Medal, Award } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const FEATURES = [
  { icon: Star, title: "XP rewards", text: "Children earn XP for every experiment and lesson." },
  { icon: Medal, title: "Badge gallery", text: "Milestones unlock playful badges and avatars." },
  { icon: Award, title: "Certificates", text: "Celebrate mastery with printable certificates." },
];

export function Features() {
  return (
    <section id="features" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Achievements"
          title="XP, badges and certificates"
          description="Learning is rewarded — play is celebrated."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="rounded-3xl border border-foreground/10 bg-foreground/5 p-8 shadow-xl backdrop-blur-xl"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-fuchsia-500 to-emerald-600">
                <feature.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-foreground/70">{feature.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
