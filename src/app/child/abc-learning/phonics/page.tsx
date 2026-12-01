import Link from "next/link";
import type { Metadata } from "next";

import { SpeakButton } from "@/components/child/SpeakButton";
import { listPhonicsLetters } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "Phonics – ABC Learning World",
  description: "Listen to letter sounds and match them to pictures",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function PhonicsPage() {
  const rows = await listPhonicsLetters();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">Phonics & Letter Sounds</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>
      <p className="mb-4 text-foreground/60">Press play to hear each sound, then say the word along with it.</p>

      {rows.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No phonics recordings have been added yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((letter) => (
            <div key={letter.id} className="rounded-lg border border-card-border bg-card p-4 shadow">
              <div className="mb-3 flex items-baseline justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-semibold text-primary">
                    {letter.uppercase}/{letter.lowercase}
                  </span>
                  <span className="text-sm text-foreground/50">{letter.name}</span>
                </div>
                <span className="text-xs font-medium text-foreground/45">{letter.ipa}</span>
              </div>
              <ul className="space-y-2.5">
                {letter.examples.map((example) => (
                  <li
                    key={example.id}
                    className="flex items-center justify-between gap-3 rounded border border-card-border/60 bg-background/40 p-2"
                  >
                    <div className="flex items-center gap-2.5">
                      {example.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={example.imageUrl}
                          alt={example.word}
                          loading="lazy"
                          className="h-12 w-12 shrink-0 rounded object-contain"
                        />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-foreground">{example.word}</p>
                        {example.description && (
                          <p className="text-xs text-foreground/55">{example.description}</p>
                        )}
                      </div>
                    </div>
                    <SpeakButton audioUrl={example.audioUrl} text={example.word} className="mt-0 shrink-0" />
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