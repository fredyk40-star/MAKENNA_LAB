import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, LockKeyhole, Sparkles } from "lucide-react";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { isLetterMastered } from "@/lib/child/letter-mastery";
import { listChildProgress, listLetters } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "Learn Letters – ABC Learning World",
  description: "Browse the alphabet letters and start learning",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LearnLettersPage() {
  const childId = await requireChildPageUser();
  const [rows, progress] = await Promise.all([listLetters(), listChildProgress(childId)]);
  const progressByLetter = new Map(progress.map((item) => [item.letterId, item.completedFlags]));
  const nextLetterIndex = rows.findIndex(
    (letter) => !isLetterMastered(progressByLetter.get(letter.id) ?? 0),
  );
  const masteredCount = rows.filter((letter) =>
    isLetterMastered(progressByLetter.get(letter.id) ?? 0),
  ).length;

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">Learn Letters</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>
      <p className="mb-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm text-foreground/75">
        <Sparkles className="mr-2 inline size-4 text-primary" aria-hidden />
        Master one letter at a time: learn it, trace and write both forms, say it aloud, then pass its quiz.
        {rows.length > 0 ? ` ${masteredCount} of ${rows.length} letters mastered.` : ""}
      </p>

      {rows.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No letters have been added yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {rows.map((letter, index) => {
            const mastered = isLetterMastered(progressByLetter.get(letter.id) ?? 0);
            const current = index === nextLetterIndex;
            const cardClass = `relative flex min-h-28 flex-col items-center justify-center rounded-2xl border p-3 text-center shadow-sm transition ${
              mastered
                ? "border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10"
                : current
                  ? "border-primary/50 bg-primary/10 hover:bg-primary/15"
                  : "border-card-border bg-card/60 text-foreground/45"
            }`;
            const card = (
              <>
                <span className={`text-4xl font-black ${mastered ? "text-emerald-700" : "text-primary"}`}>
                  {letter.uppercase} {letter.lowercase}
                </span>
                <span className="mt-1 text-xs text-foreground/60">{letter.name}</span>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold">
                  {mastered ? (
                    <><CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden /> Mastered</>
                  ) : current ? (
                    <><Sparkles className="size-3.5 text-primary" aria-hidden /> Start this letter</>
                  ) : (
                    <><LockKeyhole className="size-3.5" aria-hidden /> Locked</>
                  )}
                </span>
              </>
            );

            return mastered || current ? (
              <Link
                key={letter.id}
                href={`/child/abc-learning/letter/${letter.id}`}
                className={`${cardClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
              >
                {card}
              </Link>
            ) : (
              <div key={letter.id} className={cardClass} aria-disabled="true">
                {card}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
