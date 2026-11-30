import Link from "next/link";
import type { Metadata } from "next";

import { listLettersWithExamples } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "Alphabet Vocabulary – ABC Learning World",
  description: "Explore words that start with each letter, with pictures and audio",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function VocabularyPage() {
  const rows = (await listLettersWithExamples()).filter((letter) => letter.examples.length > 0);

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-indigo-800">Alphabet Vocabulary</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No vocabulary words have been added yet.
        </p>
      ) : (
        rows.map((letter) => (
          <section key={letter.id} className="mb-6">
            <h2 className="mb-2 text-xl font-semibold text-indigo-600">
              <Link href={`/child/abc-learning/letter/${letter.id}`} className="hover:underline">
                {letter.uppercase}/{letter.lowercase} – {letter.name}
              </Link>
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {letter.examples.map((example) => (
                <div
                  key={example.id}
                  className="flex flex-col items-center rounded bg-white bg-opacity-80 p-2 text-center shadow"
                >
                  {example.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={example.imageUrl}
                      alt={example.word}
                      loading="lazy"
                      className="mb-1 h-16 w-16 rounded object-cover"
                    />
                  )}
                  <p className="text-sm font-medium text-gray-800">{example.word}</p>
                  {example.description && <p className="text-xs text-gray-600">{example.description}</p>}
                  {example.audioUrl && (
                    <audio controls preload="none" src={example.audioUrl} className="mt-1 w-full">
                      Your browser does not support audio.
                    </audio>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </section>
  );
}
