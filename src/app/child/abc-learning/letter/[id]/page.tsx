import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { LetterMasteryLesson } from "@/components/child/LetterMasteryLesson";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { isLetterMastered } from "@/lib/child/letter-mastery";
import { getLetterWithExamples, listChildProgress, listLetters } from "@/services/alphabet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const letter = await getLetterWithExamples(id);
  return {
    title: letter ? `${letter.uppercase}/${letter.lowercase} – ABC Learning World` : "Letter – ABC Learning World",
  };
}

export default async function LetterDetailPage({ params }: Props) {
  const childId = await requireChildPageUser();
  const { id } = await params;
  const [letter, letters, progress] = await Promise.all([
    getLetterWithExamples(id),
    listLetters(),
    listChildProgress(childId),
  ]);
  if (!letter) notFound();

  const progressByLetter = new Map(progress.map((item) => [item.letterId, item.completedFlags]));
  const mastered = isLetterMastered(progressByLetter.get(letter.id) ?? 0);
  const nextLetterIndex = letters.findIndex(
    (item) => !isLetterMastered(progressByLetter.get(item.id) ?? 0),
  );
  const letterIndex = letters.findIndex((item) => item.id === letter.id);
  if (!mastered && nextLetterIndex >= 0 && letterIndex > nextLetterIndex) {
    return (
      <section className="mx-auto max-w-xl p-6 text-center">
        <p className="text-5xl" aria-hidden="true">🔒</p>
        <h1 className="mt-3 text-2xl font-extrabold text-foreground">This letter is waiting for you.</h1>
        <p className="mt-2 text-sm text-foreground/65">Finish the current letter lesson to unlock the next one.</p>
        <Link href="/child/abc-learning/learn-letters" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-bold text-white">
          Back to my letters
        </Link>
      </section>
    );
  }

  const alphabetComplete = letters.every((item) =>
    isLetterMastered(progressByLetter.get(item.id) ?? 0),
  );

  return (
    <LetterMasteryLesson
      letter={letter}
      initialFlags={progressByLetter.get(letter.id) ?? 0}
      alphabetComplete={alphabetComplete}
    />
  );
}
