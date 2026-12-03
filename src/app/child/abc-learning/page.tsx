import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Sparkles } from "lucide-react";

import { ChildLogoutButton } from "@/components/child/ChildLogoutButton";
import { DailyLearningCard } from "@/components/child/DailyLearningCard";
import { SpeakButton } from "@/components/child/SpeakButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortalCard } from "@/components/ui/PortalCard";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { isLetterMastered } from "@/lib/child/letter-mastery";
import { avatarLook } from "@/lib/parent/format";
import { listChildProgress, listLetters } from "@/services/alphabet";
import { getChildCustomization } from "@/services/child-customization";
import { getChildDailyLearningSummary } from "@/services/child-daily-learning";

export const metadata: Metadata = {
  title: "ABC Learning World – Child Portal",
  description: "Explore letters, phonics, vocabulary, and games",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const activities = [
  {
    href: "/child/abc-learning/learn-letters",
    title: "Learn Letters",
    description: "Explore A–Z uppercase and lowercase letters.",
    icon: "🔤",
  },
  {
    href: "/child/abc-learning/phonics",
    title: "Phonics & Sounds",
    description: "Listen to letter sounds and match them to pictures.",
    icon: "🔊",
  },
  {
    href: "/child/abc-learning/vocabulary",
    title: "Vocabulary",
    description: "Discover example words for every letter.",
    icon: "📚",
  },
  {
    href: "/child/abc-learning/read-along",
    title: "Read-Along Sentences",
    description: "Follow highlighted words and read short sentences aloud.",
    icon: "📖",
  },
  {
    href: "/child/abc-learning/stories",
    title: "Story Library",
    description: "Listen to illustrated stories and answer a comprehension quiz.",
    icon: "📚",
  },
  {
    href: "/child/abc-learning/tracing",
    title: "Letter Tracing",
    description: "Practise writing letters on the interactive board.",
    icon: "✏️",
  },
  {
    href: "/child/abc-learning/games",
    title: "Alphabet Games",
    description: "Play interactive letter, sound, and spelling games.",
    icon: "🎮",
  },
  {
    href: "/child/abc-learning/progress",
    title: "My Progress",
    description: "Track your completed letters and earned points.",
    icon: "📊",
  },
  {
    href: "/child/abc-learning/rewards",
    title: "My Rewards",
    description: "See all the badges you have unlocked.",
    icon: "🏅",
  },
  {
    href: "/child/123-numbers",
    title: "123 Numbers World",
    description: "Explore numbers, counting, and everyday maths.",
    icon: "🔢",
  },
  {
    href: "/child/culture",
    title: "Ghanaian Languages & Culture",
    description: "Practise greetings and discover Adinkra ideas.",
    icon: "🇬🇭",
  },
  {
    href: "/child/discovery",
    title: "Our World & Science",
    description: "Explore plants, animals, weather and healthy habits.",
    icon: "🌍",
  },
];

export default async function ABCLearningHome() {
  const childId = await requireChildPageUser();
  const [customization, dailyLearning, allLetters, progress] = await Promise.all([
    getChildCustomization(childId),
    getChildDailyLearningSummary(childId),
    listLetters(),
    listChildProgress(childId),
  ]);

  const look = avatarLook(customization?.avatarId ?? "emerald");
  const completedLetterIds = new Set(
    progress.filter((p) => isLetterMastered(p.completedFlags)).map((p) => p.letterId),
  );
  const nextLetter = allLetters.find((letter) => !completedLetterIds.has(letter.id));

  const nextAdventure = nextLetter
    ? {
        href: `/child/abc-learning/letter/${nextLetter.id}`,
        label: `Start Letter ${nextLetter.uppercase} ${nextLetter.lowercase}`,
        detail: `${completedLetterIds.size} of ${allLetters.length || 26} letters completed. Let's learn "${nextLetter.name}" next!`,
      }
    : {
        href: "/child/abc-learning/games",
        label: "Play Alphabet Mastery Games",
        detail: "You have explored all the letters! Practise and earn bonus stars in games.",
      };

  const welcomeMessage = "Hello, Little Explorer! Let's learn our letters, sounds and words!";

  return (
    <section className="flex flex-col gap-6 py-2">
      <PageHeader
        title="ABC Learning World"
        subtitle={
          customization?.firstName
            ? `Welcome back, ${customization.firstName}! ${welcomeMessage}`
            : welcomeMessage
        }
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
            <SpeakButton text={welcomeMessage} label="Hear welcome" className="mt-0 min-h-11 rounded-full px-4" />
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

      {/* Recommended next adventure based on real progress */}
      <div className="animate-fade-in-up flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Next Adventure
          </p>
          <p className="text-base font-semibold text-foreground">{nextAdventure.detail}</p>
        </div>
        <Link
          href={nextAdventure.href}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-md transition hover:brightness-110 active:scale-95"
        >
          <span>{nextAdventure.label}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <DailyLearningCard {...dailyLearning} />

      <StaggeredGrid columns={3} gap="md" delayBase={40} delayStep={50}>
        {activities.map((activity) => (
          <PortalCard key={activity.href} href={activity.href} variant="elevated" padding="lg" className="h-full">
            <div className="flex items-start gap-3">
              <span
                className="shrink-0 text-4xl transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              >
                {activity.icon}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold text-primary">{activity.title}</h2>
                <p className="mt-1 text-sm text-foreground/65">{activity.description}</p>
              </div>
              <ArrowRight
                className="size-5 shrink-0 text-foreground/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </div>
          </PortalCard>
        ))}
      </StaggeredGrid>
    </section>
  );
}
