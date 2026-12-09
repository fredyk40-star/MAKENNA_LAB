"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, FlaskConical, Sigma, Sparkles } from "lucide-react";
import { RobotMascot } from "@/components/shared/illustrations/RobotMascot";
import { MagneticLink } from "@/components/shared/MagneticLink";

export function Hero() {
  return (
    <section id="home" className="relative overflow-hidden bg-gradient-to-b from-emerald-500/10 via-sky-400/10 to-transparent">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute top-10 right-0 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-80 w-80 rounded-full bg-amber-300/15 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 py-20 sm:py-28 lg:grid-cols-2 lg:gap-8 lg:py-32">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="relative z-10 text-center lg:text-left"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-card/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 dark:text-emerald-300 shadow-sm backdrop-blur-md">
            <Sparkles className="h-4 w-4" aria-hidden />
            AI-Powered Learning Lab
          </span>

          <h1 className="mt-6 bg-linear-to-r from-emerald-600 via-teal-600 to-sky-600 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-6xl">
            Discover. Learn. Experiment. Create.
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-muted lg:mx-0">
            MAKENNA LAB is an AI-powered educational playground that turns play
            into learning for children aged 5-15, aligned with the Ghanaian
            curriculum.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row lg:justify-start">
            <Link
              href="/register"
              className="ripple-button liquid-fill inline-flex h-14 items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-teal-500 px-8 text-base font-semibold text-white shadow-lg shadow-emerald-500/30"
            >
              <span className="relative z-10 inline-flex items-center gap-2">
                Get Started
                <ArrowRight className="h-5 w-5" aria-hidden />
              </span>
            </Link>
            <MagneticLink
              href="/sample-lesson"
              className="h-14 rounded-full border border-emerald-500/25 bg-card/80 px-8 text-base font-semibold text-emerald-800 dark:text-emerald-200 dark:text-emerald-200 shadow-sm backdrop-blur-xl hover:bg-emerald-500/100/10"
            >
              See a sample lesson
              <ArrowRight className="h-5 w-5" aria-hidden />
            </MagneticLink>
          </div>

          <p className="mt-6 text-sm font-medium text-muted-foreground">
            Ages 5–15 · AI tutor · Safe parent-managed accounts
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-md"
        >
          <motion.div
            animate={{ y: [0, -12, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <div
              aria-hidden
              className="absolute inset-0 rounded-full bg-linear-to-br from-emerald-600/40 to-cyan-400/30 blur-3xl"
            />
            <RobotMascot className="relative h-auto w-full" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="absolute -left-4 top-8 flex items-center gap-3 rounded-2xl border border-card-border bg-card/90 px-4 py-3 shadow-xl backdrop-blur-xl sm:-left-10"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 to-teal-500">
              <FlaskConical className="h-5 w-5 text-foreground" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Science Lab</p>
              <p className="text-xs text-muted-foreground">Experiment safely</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.65 }}
            className="absolute -bottom-6 -right-2 flex items-center gap-3 rounded-2xl border border-card-border bg-card/90 px-4 py-3 shadow-xl backdrop-blur-xl sm:-right-6"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-cyan-400 to-blue-500">
              <Sigma className="h-5 w-5 text-foreground" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Math Lab</p>
              <p className="text-xs text-muted-foreground">Numbers unlocked</p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
