import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";

import { ChildLogoutButton } from "@/components/child/ChildLogoutButton";
import { DailyLearningCard } from "@/components/child/DailyLearningCard";
import { SpeakButton } from "@/components/child/SpeakButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortalCard } from "@/components/ui/PortalCard";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { avatarLook } from "@/lib/parent/format";
import { getChildCustomization } from "@/services/child-customization";
import { getChildDailyLearningSummary } from "@/services/child-daily-learning";

export const metadata: Metadata = {
  title: "123 Numbers World",
  description: "Explore numbers and counting in a fun, child-friendly learning world.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categories = [
  {
    title: "Numbers & Counting",
    icon: "🔢",
    description: "Recognise numbers and practise counting.",
    activities: [
      { href: "/child/123-numbers/learn", label: "Master Numbers 0–20", icon: "🌟" },
      { href: "/child/123-numbers/explore", label: "Explore Number Ranges", icon: "🔢" },
      { href: "/child/123-numbers/count", label: "Count Objects", icon: "🍎" },
      { href: "/child/123-numbers/names", label: "Number Names", icon: "📖" },
      { href: "/child/123-numbers/tracing", label: "Number Tracing & Writing", icon: "✏️" },
    ],
  },
  {
    title: "Comparing & Operations",
    icon: "➕",
    description: "Explore number relationships and solve problems.",
    activities: [
      { href: "/child/123-numbers/matching", label: "Number & Quantity Matching", icon: "🧩" },
      { href: "/child/123-numbers/compare", label: "Compare Numbers", icon: "⚖️" },
      { href: "/child/123-numbers/operations", label: "Addition & Subtraction", icon: "➕" },
      { href: "/child/123-numbers/patterns", label: "Number Patterns", icon: "🔁" },
    ],
  },
  {
    title: "Shapes & Real-World Maths",
    icon: "📐",
    description: "Discover shapes, measures, money and time.",
    activities: [
      { href: "/child/123-numbers/shapes-measurement", label: "Shapes & Measurement", icon: "📐" },
      { href: "/child/123-numbers/everyday", label: "Everyday Mathematics", icon: "🪙" },
    ],
  },
  {
    title: "Games, Practice & My Journey",
    icon: "🎮",
    description: "Play, practise and celebrate your progress.",
    activities: [
      { href: "/child/123-numbers/games", label: "Mathematics Games", icon: "🎮" },
      { href: "/child/123-numbers/practice", label: "Practice & Assessments", icon: "📝" },
      { href: "/child/123-numbers/progress", label: "My Progress", icon: "📊" },
      { href: "/child/123-numbers/rewards", label: "My Rewards", icon: "🏅" },
    ],
  },
  {
    title: "Ghanaian Languages & Culture",
    icon: "🇬🇭",
    description: "Practise greetings and discover Adinkra ideas.",
    activities: [{ href: "/child/culture", label: "Words from Home", icon: "🗣️" }],
  },
  {
    title: "Our World & Science",
    icon: "🌍",
    description: "Explore plants, animals, weather and healthy habits.",
    activities: [{ href: "/child/discovery", label: "Discovery World", icon: "🔎" }],
  },
];

export default async function NumbersWorldHome() {
  const childId = await requireChildPageUser();
  const [customization, dailyLearning] = await Promise.all([
    getChildCustomization(childId),
    getChildDailyLearningSummary(childId),
  ]);

  const look = avatarLook(customization?.avatarId ?? "emerald");
  const welcome = customization?.firstName
    ? `Hello, ${customization.firstName}! Let's count, explore numbers and become a Maths Star!`
    : "Hello, Little Explorer! Let's count, explore numbers and become a Maths Star!";

  return (
    <div className="flex flex-col gap-6 py-2">
      <PageHeader
        title="123 Numbers World"
        subtitle="Count, compare, measure, and play maths games."
        badge={
          <div
            className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br ${look.gradient} text-2xl shadow-md ring-2 ${look.ring}`}
            aria-hidden="true"
          >
            {look.emoji}
          </div>
        }
        actions={
          <>
            <Link
              href="/child/customize"
              className="inline-flex min-h-11 items-center rounded-full border border-card-border bg-card px-4 text-sm font-bold text-foreground transition hover:bg-foreground/5"
            >
              Make it yours
            </Link>
            <ChildLogoutButton />
          </>
        }
      />

      <header className="animate-fade-in-up rounded-3xl bg-gradient-to-br from-sky-500 to-indigo-600 p-6 text-white shadow-lg sm:p-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h2 className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-3xl">{welcome}</h2>
        <SpeakButton
          text={welcome}
          label="Hear welcome"
          className="mt-4 border border-white/30 bg-white/15 text-white"
        />
      </header>

      <DailyLearningCard {...dailyLearning} />

      <StaggeredGrid columns={2} gap="md" delayBase={40} delayStep={60}>
        {categories.map((category) => (
          <PortalCard key={category.title} variant="elevated" padding="md" soundOnTap={false} className="h-full">
            <div className="mb-3 flex items-center gap-3">
              <span className="text-3xl" aria-hidden="true">
                {category.icon}
              </span>
              <div>
                <h2 className="text-lg font-bold text-foreground">{category.title}</h2>
                <p className="text-sm text-foreground/65">{category.description}</p>
              </div>
            </div>
            <nav aria-label={category.title} className="grid gap-2">
              {category.activities.map((activity) => (
                <Link
                  key={activity.href}
                  href={activity.href}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-card-border bg-background/80 px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="text-xl" aria-hidden="true">
                    {activity.icon}
                  </span>
                  <span>{activity.label}</span>
                  <ArrowRight className="ml-auto size-4 text-foreground/45" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </PortalCard>
        ))}
      </StaggeredGrid>

      <Link
        href="/child/abc-learning"
        className="inline-flex min-h-11 items-center gap-2 self-center rounded-full border border-card-border bg-card px-5 py-2.5 text-sm font-semibold text-primary shadow-sm transition hover:bg-foreground/5"
      >
        <span>Visit ABC Learning World</span>
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
