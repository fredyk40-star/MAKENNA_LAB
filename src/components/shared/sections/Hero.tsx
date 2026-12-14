"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Star } from "lucide-react";
import { RobotMascot } from "@/components/shared/illustrations/RobotMascot";
import { MagneticLink } from "@/components/shared/MagneticLink";
import { reportMarketingEvent } from "@/lib/telemetry/client";

const TRUST_POINTS = [
  { icon: Star, label: "Ages 5–15" },
  { icon: Sparkles, label: "Ghana curriculum" },
  { icon: ShieldCheck, label: "Parent-managed" },
];

export function Hero() {
  return (
    <section id="home" className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-28 left-1/2 h-[26rem] w-[46rem] -translate-x-1/2 rounded-full bg-ember-peach/30 blur-3xl" />
        <div className="absolute right-0 top-8 h-72 w-72 rounded-full bg-ember-coral/15 blur-3xl" />
        <div className="absolute -bottom-20 left-0 h-80 w-80 rounded-full bg-ember-plum/15 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="relative z-10 text-center lg:text-left"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-panel-border bg-ember-panel px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-accent shadow-sm">
            <Sparkles className="h-4 w-4" aria-hidden />
            AI-powered learning lab
          </span>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-ember-ink sm:text-5xl lg:text-6xl">
            Big discoveries
            <span className="block bg-linear-to-r from-ember-coral via-ember-plum to-ember-accent bg-clip-text text-transparent">
              start with play.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8 lg:mx-0">
            MAKENNA LAB turns lessons into hands-on adventures for curious kids
            aged 5–15, aligned with the Ghanaian curriculum and guided by a safe
            AI tutor.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
            <Link
              href="/register"
              onClick={() => reportMarketingEvent("cta_click", "parent_signup")}
              className="ripple-button liquid-fill inline-flex h-14 items-center justify-center gap-2 rounded-full bg-linear-to-r from-ember-coral to-ember-plum px-7 text-base font-semibold text-white shadow-lg shadow-ember-coral/25"
            >
              <span className="relative z-10 inline-flex items-center gap-2">
                Start learning
                <ArrowRight className="h-5 w-5" aria-hidden />
              </span>
            </Link>
            <MagneticLink
              href="/sample-lesson"
              onClick={() => reportMarketingEvent("cta_click", "sample_lesson")}
              className="h-14 rounded-full border border-ember-panel-border bg-ember-panel px-7 text-base font-semibold text-ember-ink shadow-sm hover:bg-ember-peach/10"
            >
              See a sample lesson
              <ArrowRight className="h-5 w-5" aria-hidden />
            </MagneticLink>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
            {TRUST_POINTS.map((point) => (
              <span key={point.label} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <point.icon className="h-4 w-4 text-ember-coral" aria-hidden />
                {point.label}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.12, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-sm lg:max-w-md"
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <div
              aria-hidden
              className="absolute inset-4 rounded-full bg-linear-to-br from-ember-coral/25 via-ember-peach/30 to-ember-plum/20 blur-3xl"
            />
            <RobotMascot className="relative h-auto w-full drop-shadow-2xl" />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
