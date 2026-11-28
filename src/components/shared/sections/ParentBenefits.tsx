"use client";

import { motion } from "motion/react";
import { ShieldCheck, TrendingUp, Users } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Safe, parent-managed",
    text: "Parents control screen time, content and spending of learning time.",
  },
  {
    icon: TrendingUp,
    title: "Progress insights",
    text: "Reports show skills mastered, strengths and next steps.",
  },
  {
    icon: Users,
    title: "Family learning",
    text: "Shared activities that turn family time into learning time.",
  },
];

export function ParentBenefits() {
  return (
    <section id="parents" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Parent Benefits"
          title="Everything you need to guide learning"
          description="Tools that keep parents informed without hovering over every click."
        />

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {BENEFITS.map((benefit, index) => (
            <motion.div
              key={benefit.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
              className="rounded-3xl border border-foreground/10 bg-foreground/5 p-8 shadow-xl backdrop-blur-xl"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-cyan-400 to-blue-500">
                <benefit.icon className="h-7 w-7 text-foreground" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold text-foreground">{benefit.title}</h3>
              <p className="mt-3 text-sm leading-6 text-foreground/70">{benefit.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
