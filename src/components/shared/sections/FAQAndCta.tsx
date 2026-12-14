"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, ChevronDown, MessageCircle } from "lucide-react";
import { MagneticLink } from "@/components/shared/MagneticLink";
import { reportMarketingEvent } from "@/lib/telemetry/client";

const FAQS = [
  {
    question: "What ages is MAKENNA LAB for?",
    answer:
      "Children aged 5–15 learn through three growing environments: Little Explorers (5–7), Young Discoverers (8–11) and Future Innovators (12–15).",
  },
  {
    question: "Do children need an email address?",
    answer:
      "No. Parents create a child profile with a friendly username and PIN, and children sign in with those details.",
  },
  {
    question: "Is the learning aligned to the Ghanaian curriculum?",
    answer:
      "Yes. Lessons and activities are mapped to national learning goals across literacy, maths, science and creative subjects.",
  },
  {
    question: "How safe is the AI tutor?",
    answer:
      "The tutor is built for learning support and stays age-appropriate. Parents can switch it on or off for each child.",
  },
];

export function FAQAndCta() {
  return (
    <section id="faq" className="relative scroll-mt-20 bg-ember-peach/10 px-5 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-panel-border bg-ember-panel px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-accent shadow-sm">
            Quick answers
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ember-ink sm:text-4xl">
            What parents ask us most
          </h2>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {FAQS.map((faq, index) => (
            <motion.details
              key={faq.question}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: index * 0.05, ease: "easeOut" }}
              className="group rounded-2xl border border-ember-panel-border bg-ember-panel p-5 shadow-sm"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ember-ink marker:content-none">
                <span>{faq.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ember-coral transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
            </motion.details>
          ))}
        </div>

        <div className="mt-4 flex justify-center">
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ember-accent underline-offset-4 hover:underline"
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            Still have a question? Talk to our team
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative mt-10 overflow-hidden rounded-3xl bg-linear-to-br from-ember-coral via-ember-plum to-ember-indigo p-8 text-center text-white shadow-2xl shadow-ember-plum/20 sm:p-12"
        >
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-ember-peach/30 blur-3xl" />
          <div className="relative">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              Ready to spark a love of learning?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
              Create a parent account to set up your child yourself, let your child sign up for
              a self-created account, or talk to us about bringing MAKENNA LAB to your school.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                onClick={() => reportMarketingEvent("cta_click", "parent_signup")}
                className="ripple-button inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ember-plum shadow-lg"
              >
                Create parent account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <MagneticLink
                href="/teacher/login"
                onClick={() => reportMarketingEvent("cta_click", "teacher_login")}
                className="h-12 rounded-full border border-white/40 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20"
              >
                For schools & teachers
              </MagneticLink>
              <Link
                href="/student/signup"
                onClick={() => reportMarketingEvent("cta_click", "student_signup")}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Create a student account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <p className="mt-4 text-sm text-white/75">
              Already have an account?{" "}
              <Link href="/login" onClick={() => reportMarketingEvent("cta_click", "sign_in")} className="font-semibold text-white underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
