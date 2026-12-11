import Link from "next/link";
import type { Metadata } from "next";

import { VocabularyExplorer } from "@/components/child/VocabularyExplorer";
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
    <section className="pb-2">
      <div className="mx-auto mb-3 flex max-w-5xl items-center justify-between gap-2 px-1">
        <h1 className="text-lg font-bold text-foreground sm:text-xl">Vocabulary</h1>
        <Link
          href="/child/abc-learning"
          className="rounded-full border border-card-border bg-card px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-foreground/5"
        >
          Back to portal
        </Link>
      </div>
      <VocabularyExplorer letters={letters} />
    </section>
  );
}
