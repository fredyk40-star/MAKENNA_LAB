"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MagneticLink } from "@/components/shared/MagneticLink";

export function CTASection() {
  return (
    <section className="relative px-6 py-20 sm:py-28">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="mx-auto max-w-5xl rounded-3xl border border-foreground/15 bg-foreground/5 p-10 text-center shadow-2xl backdrop-blur-xl sm:p-16"
      >
        <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Ready to spark your child&rsquo;s love of learning?
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-foreground/70">
          Join MAKENNA LAB and let curiosity lead the way from discovery to
          creation.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href="/register"
            className="ripple-button liquid-fill inline-flex h-14 items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-8 text-base font-semibold text-foreground shadow-lg shadow-emerald-500/30"
          >
            <span className="relative z-10 inline-flex items-center gap-2">
              Get Started
              <ArrowRight className="h-5 w-5" aria-hidden />
            </span>
          </Link>
          <MagneticLink
            href="#learning"
            className="h-14 rounded-full border border-foreground/20 bg-foreground/10 px-8 text-base font-semibold text-foreground backdrop-blur-xl"
          >
            Explore Learning
          </MagneticLink>
        </div>
      </motion.div>
    </section>
  );
}
