import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { getLetterWithExamples } from "@/services/alphabet";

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
  const { id } = await params;
  const letter = await getLetterWithExamples(id);
  if (!letter) notFound();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href="/child/abc-learning/learn-letters" className="text-sm font-medium text-indigo-700 hover:underline">
          ← All letters
        </Link>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Portal home
        </Link>
      </div>

      <div className="rounded-xl bg-white bg-opacity-80 p-6 text-center shadow">
        <p className="text-sm font-medium uppercase tracking-wide text-indigo-500">{letter.name}</p>
        <p className="mt-2 text-7xl font-bold text-indigo-800">
          {letter.uppercase} {letter.lowercase}
        </p>
        <p className="mt-2 text-sm text-gray-600">Sound: {letter.ipa}</p>
      </div>

      <h2 className="mt-6 mb-3 text-xl font-semibold text-indigo-700">Words with {letter.uppercase}</h2>
      {letter.examples.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No example words have been added for this letter yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {letter.examples.map((example) => (
            <div
              key={example.id}
              className="flex flex-col items-center rounded bg-white bg-opacity-80 p-3 text-center shadow"
            >
              {example.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={example.imageUrl}
                  alt={example.word}
                  loading="lazy"
                  className="mb-2 h-20 w-20 rounded object-cover"
                />
              )}
              <p className="font-semibold text-gray-800">{example.word}</p>
              {example.description && <p className="text-xs text-gray-600">{example.description}</p>}
              {example.audioUrl && (
                <audio controls preload="none" src={example.audioUrl} className="mt-2 w-full">
                  Your browser does not support audio.
                </audio>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
