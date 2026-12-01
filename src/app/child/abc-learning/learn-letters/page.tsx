import Link from "next/link";
import type { Metadata } from "next";

import { listLetters } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "Learn Letters – ABC Learning World",
  description: "Browse the alphabet letters and start learning",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LearnLettersPage() {
  const rows = await listLetters();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">Learn Letters</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No letters have been added yet.
        </p>
      ) : (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8">
          {rows.map((letter) => (
            <Link
              key={letter.id}
              href={`/child/abc-learning/letter/${letter.id}`}
              className="flex flex-col items-center rounded border border-card-border bg-card p-2 shadow hover:bg-foreground/5"
            >
              <span className="text-3xl font-semibold text-primary">{letter.uppercase}</span>
              <span className="text-xs text-foreground/50">
                {letter.lowercase} · {letter.name}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
