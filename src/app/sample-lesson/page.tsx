import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Lightbulb, PencilLine, Target } from "lucide-react";

import { Footer } from "@/components/shared/Footer";
import { Navbar } from "@/components/shared/Navbar";

export const metadata: Metadata = {
  title: "Sample lesson",
  description: "See how a MAKENNA LAB lesson works: learn, try, check, and earn progress.",
};

const steps = [
  {
    label: "Step 1 of 4",
    title: "Learn",
    icon: BookOpen,
    tone: "border-ember-indigo/25 bg-ember-indigo/10 text-ember-indigo",
    body: "Fractions help us share fairly. A fraction shows equal parts of one whole.",
    example: "Goal: I can explain what 1/2 means. Example: If 1 pizza is cut into 2 equal parts, 1 part is 1/2.",
  },
  {
    label: "Step 2 of 4",
    title: "See an example",
    icon: Lightbulb,
    tone: "border-violet-400/25 bg-violet-400/10 text-violet-100",
    body: "Example (Ages 8–11): A chocolate bar has 4 equal squares. You eat 1 square.",
    example: "Watch for this: The parts must be equal. 1 out of 4 equal parts is 1/4.",
  },
  {
    label: "Step 3 of 4",
    title: "Guided practice",
    icon: PencilLine,
    tone: "border-ember-plum/25 bg-ember-plum/10 text-ember-plum",
    body: "Try this now: A circle is cut into 2 equal parts. You shade 1 part. What fraction is shaded?",
    example: "Tip: Count the shaded parts, then count all equal parts.",
    practice: "Answer: 1/2",
  },
  {
    label: "Step 4 of 4",
    title: "Quick check",
    icon: Target,
    tone: "border-ember-coral/25 bg-ember-coral/10 text-ember-plum",
    body: "You are ready. Answer the check question to finish the lesson and earn XP.",
    example: "Remember: I can explain what 1/2 means.",
    practice: "Check: A rectangle is split into 4 equal parts and 1 part is shaded. What fraction is shaded? (1/4)",
  },
];

export default function SampleLessonPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar />
      <main className="flex-1 px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-ember-plum/20 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ember-plum shadow-sm">
            Sample lesson
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            See how a MAKENNA LAB lesson works
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-foreground/70">
            Every lesson is built to be simple for children: learn the idea, see an example, try it, then do a quick check.
            This is a sample Maths lesson for ages 8–11.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-foreground/55">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-indigo/25 bg-ember-indigo/10 px-3 py-1.5 text-ember-indigo"><BookOpen className="size-3.5" aria-hidden /> Learn</span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1.5 text-violet-100"><Lightbulb className="size-3.5" aria-hidden /> See</span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-plum/25 bg-ember-plum/10 px-3 py-1.5 text-ember-plum"><PencilLine className="size-3.5" aria-hidden /> Try</span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-coral/25 bg-ember-coral/10 px-3 py-1.5 text-ember-plum"><Target className="size-3.5" aria-hidden /> Check</span>
          </div>

          <div className="mt-10 space-y-5">
            {steps.map((step) => (
              <article key={step.title} className="rounded-3xl border border-foreground/10 bg-foreground/5 p-6 shadow-xl backdrop-blur-xl sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">{step.label}</p>
                    <h2 className="mt-2 text-2xl font-bold text-foreground">{step.title}</h2>
                  </div>
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${step.tone}`}>
                    <step.icon className="size-5" aria-hidden />
                  </span>
                </div>
                <p className="mt-4 text-sm leading-7 text-foreground/75">{step.body}</p>
                <div className="mt-4 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Example / tip</p>
                  <p className="mt-2 text-sm leading-6 text-foreground/70">{step.example}</p>
                </div>
                {step.practice ? (
                  <div className="mt-4 rounded-2xl border border-ember-coral/25 bg-ember-coral/5 p-4">
                    <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-ember-plum">
                      <PencilLine className="size-3.5" aria-hidden /> Try it
                    </p>
                    <p className="mt-2 text-sm text-foreground/75">{step.practice}</p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>

          <div className="mt-10 rounded-3xl border border-ember-coral/20 bg-ember-coral/5 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 text-ember-coral" aria-hidden />
              <div>
                <h2 className="text-xl font-bold text-foreground">What happens after a lesson?</h2>
                <p className="mt-2 text-sm leading-7 text-foreground/70">
                  When a child finishes a lesson, MAKENNA LAB checks their answers, saves progress, awards XP, and can unlock milestones like certificates.
                  Parents can see progress and control what the child can access.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="ripple-button liquid-fill inline-flex h-12 items-center justify-center gap-2 rounded-full bg-linear-to-r from-ember-coral to-ember-plum px-6 text-sm font-semibold text-white shadow-lg shadow-ember-coral/25"
              >
                <span className="relative z-10 inline-flex items-center gap-2">Create parent account <ArrowRight className="size-4" aria-hidden /></span>
              </Link>
              <Link
                href="/"
                className="inline-flex h-12 items-center justify-center rounded-full border border-foreground/20 bg-foreground/10 px-6 text-sm font-semibold text-foreground"
              >
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
