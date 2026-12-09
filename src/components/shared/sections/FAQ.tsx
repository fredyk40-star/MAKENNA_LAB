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
      "No. Parents create a child profile with a friendly username and PIN. Children sign in to their own learning space with those details.",
  },
  {
    question: "How does the AI tutor keep learning safe and appropriate?",
    answer:
      "The AI tutor is built for learning support and is parent-managed. Parents can turn the AI tutor on or off for each child, and responses are designed to stay age-appropriate.",
  },
  {
    question: "Is the content aligned with the Ghanaian curriculum?",
    answer:
      "Yes. MAKENNA LAB content is mapped to national learning goals across mathematics, science, literacy and creative subjects.",
  },
  {
    question: "Can parents control what a child can access?",
    answer:
      "Yes. Parents can manage child access to lessons, quizzes, games, and the AI tutor. Learning content is also filtered to be age-appropriate.",
  },
  {
    question: "How do certificates work?",
    answer:
      "Children earn certificates when they reach learning milestones (for example, quiz mastery or lesson milestones). Each certificate includes the child’s name, achievement, issue date, and a verification code, and can be printed or saved as a PDF.",
  },
  {
    question: "How do parents track progress?",
    answer:
      "Parents can see learning progress such as completed lessons, quiz results, XP, streaks, and earned certificates through the parent experience.",
  },
  {
    question: "What devices can we use? Does it work offline?",
    answer:
      "MAKENNA LAB works on modern phones, tablets, and computers through the web. It supports progressive web app (PWA) features, so key learning experiences can be designed to work with limited connectivity.",
  },
  {
    question: "How do we get access?",
    answer:
      "Parents can create an account to set up a child profile and start learning. Schools and teachers can use the school sign-in or contact the MAKENNA LAB team for access and onboarding.",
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
                  className="h-5 w-5 shrink-0 text-emerald-600 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
            </motion.details>
          ))}
        </div>
      </div>
    </section>
  );
}
