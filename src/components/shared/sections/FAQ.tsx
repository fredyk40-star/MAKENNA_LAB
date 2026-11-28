"use client";

import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { SectionHeading } from "@/components/shared/SectionHeading";

const FAQS = [
  {
    question: "What ages is MAKENNA LAB designed for?",
    answer:
      "MAKENNA LAB supports children aged 5–15 through three learning environments: Little Explorers (5–7), Young Discoverers (8–11) and Future Innovators (12–15).",
  },
  {
    question: "Do children need personal email addresses?",
    answer:
      "No. Parents create a child profile with a friendly username and PIN. Children simply log into their own learning environment.",
  },
  {
    question: "How does the AI tutor keep learning safe and appropriate?",
    answer:
      "The AI tutor generates personalized, age-appropriate content aligned with the Ghanaian curriculum and is reviewed before publication.",
  },
  {
    question: "Is the content aligned with the Ghanaian curriculum?",
    answer:
      "Yes. MAKENNA LAB content is mapped to national learning goals across mathematics, science, literacy and creative subjects.",
  },
  {
    question: "How do parents track their child's progress?",
    answer:
      "Parents receive progress insights, skill mastery reports and achievement notifications through the parent portal.",
  },
  {
    question: "Is MAKENNA LAB available offline?",
    answer:
      "The platform is designed for progressive web app usage, with lessons and activities that can work offline through PWA support.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="relative px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-3xl">
        <SectionHeading
          eyebrow="FAQ"
          title="Frequently asked questions"
          description="Everything parents and young learners ask us."
        />

        <div className="mt-14 space-y-4">
          {FAQS.map((faq, index) => (
            <motion.details
              key={faq.question}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: index * 0.05, ease: "easeOut" }}
              className="group rounded-2xl border border-foreground/10 bg-foreground/5 p-6 shadow-lg backdrop-blur-xl"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-foreground marker:content-none">
                <span>{faq.question}</span>
                <ChevronDown
                  className="h-5 w-5 shrink-0 text-emerald-300 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-4 text-sm leading-7 text-foreground/70">{faq.answer}</p>
            </motion.details>
          ))}
        </div>
      </div>
    </section>
  );
}
