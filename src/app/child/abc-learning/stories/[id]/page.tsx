import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StoryReader } from "@/components/child/StoryReader";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { getStory } from "@/lib/stories/data";

export const metadata: Metadata = {
  title: "Read a Story – ABC Learning World",
  description: "Listen to an illustrated story and answer a short quiz",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ resume?: string | string[] }>;
};

export default async function StoryPage({ params, searchParams }: Props) {
  await requireChildPageUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const story = await getStory(id);
  if (!story) notFound();

  return (
    <section className="space-y-4 p-4">
      <Link href="/child/abc-learning/stories" className="text-sm font-medium text-primary hover:underline">
        ← Story Library
      </Link>
      <StoryReader
        key={story.id}
        story={story}
        resumeRequested={query.resume === "1"}
      />
    </section>
  );
}
