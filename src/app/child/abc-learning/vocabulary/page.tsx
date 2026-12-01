import Link from "next/link";
import type { Metadata } from "next";

import { SpeakButton } from "@/components/child/SpeakButton";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listLettersWithExamples } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "Vocabulary – ABC Learning World",
  description: "Learn words for each letter of the alphabet",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function VocabularyPage() {
  await requireChildPageUser();
  const letters = await listLettersWithExamples();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">Vocabulary</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {letters.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No vocabulary words have been added yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6">
          {letters.map((letter) => (
            <div
              key={letter.id}
              className="rounded-lg border border-card-border bg-card p-4 shadow hover:bg-foreground/5"
            >
              <div className="mb-3 flex items-baseline gap-2">
                <span className="text-3xl font-semibold text-primary">
                  {letter.uppercase}/{letter.lowercase}
                </span>
                <span className="text-sm text-foreground/50">{letter.name}</span>
              </div>
              <ul className="space-y-3">
                {letter.examples.map((example) => (
                  <li
                    key={example.id}
                    className="flex flex-col items-center rounded border border-card-border/60 bg-background/40 p-2 text-center"
                  >
                    {example.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={example.imageUrl}
                        alt={example.word}
                        loading="lazy"
                        className="mb-1.5 h-14 w-14 rounded object-contain"
                      />
                    )}
                    <p className="text-sm font-semibold text-foreground">{example.word}</p>
                    {example.description && (
                      <p className="mt-0.5 text-xs text-foreground/55">{example.description}</p>
                    )}
                    <SpeakButton audioUrl={example.audioUrl} text={example.word} className="w-full" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}