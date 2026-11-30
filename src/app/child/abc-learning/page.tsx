import Link from "next/link";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";

export const metadata: Metadata = {
  title: "ABC Learning World",
  description: "Alphabet learning portal for children",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const activities = [
  { href: "/child/abc-learning/learn-letters", label: "Learn Letters", icon: "🔤" },
  { href: "/child/abc-learning/phonics", label: "Phonics & Sounds", icon: "🔊" },
  { href: "/child/abc-learning/tracing", label: "Tracing & Writing", icon: "✏️" },
  { href: "/child/abc-learning/vocabulary", label: "Vocabulary", icon: "📚" },
  { href: "/child/abc-learning/games", label: "Alphabet Games", icon: "🎮" },
  { href: "/child/abc-learning/progress", label: "My Progress", icon: "📊" },
  { href: "/child/abc-learning/rewards", label: "My Rewards", icon: "🏅" },
];

export default async function ABCLearningHome() {
  const childId = await requireChildPageUser();
  const [child] = await db
    .select({ firstName: children.firstName })
    .from(children)
    .where(eq(children.id, childId))
    .limit(1);

  return (
    <main className="flex flex-col items-center justify-center gap-6 p-4 text-center">
      <h1 className="text-3xl font-bold text-indigo-800">
        {child?.firstName ? `Hello, ${child.firstName}!` : "Hello, Little Explorer!"} Let&apos;s learn our letters,
        sounds and words!
      </h1>
      <nav className="grid max-w-md grid-cols-2 gap-4">
        {activities.map((activity) => (
          <Link
            key={activity.href}
            href={activity.href}
            className="flex flex-col items-center gap-1 rounded-lg bg-white bg-opacity-80 p-4 shadow-md hover:shadow-lg"
          >
            <span className="text-2xl" aria-hidden="true">
              {activity.icon}
            </span>
            <span className="text-sm font-semibold text-indigo-800">{activity.label}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
