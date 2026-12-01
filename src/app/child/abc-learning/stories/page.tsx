import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listStories } from "@/lib/stories/data";

export const metadata: Metadata = {
  title: "Story Library – ABC Learning World",
  description: "Read original illustrated stories and answer a short quiz",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function StoryLibraryPage() {
  await requireChildPageUser();
  const stories = await listStories();

  return (
    <section className="space-y-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Story Library</h1>
          <p className="mt-1 text-foreground/65">Choose a story, listen along, and try the quiz.</p>
        </div>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {stories.length === 0 ? (
        <p className="rounded-xl border border-card-border bg-card p-5 text-foreground/70">
          No stories are ready yet. Generate the story library assets to get started.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((story) => (
            <Link
              key={story.id}
              href={`/child/abc-learning/stories/${story.id}`}
              className="rounded-2xl border border-card-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:bg-foreground/5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <p className="text-xs font-bold uppercase tracking-wide text-primary">{story.level}</p>
              <h2 className="mt-1 text-lg font-bold text-foreground">{story.title}</h2>
              <p className="mt-2 text-sm text-foreground/65">
                {story.pages.length} pages · {story.questions.length} quiz questions
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
