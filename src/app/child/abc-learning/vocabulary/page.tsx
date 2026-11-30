import Link from "next/link";
import type { Metadata } from "next";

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
        <h1 className="text-2xl font-bold text-indigo-800">Vocabulary</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>

      {letters.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No vocabulary words have been added yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {letters.map((letter) => (
            <div
              key={letter.id}
              className="rounded-lg bg-white bg-opacity-80 p-4 shadow hover:shadow-lg"
            >
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold text-indigo-600">
                  {letter.uppercase}/{letter.lowercase}
                </span>
                <span className="text-sm text-gray-600">{letter.name}</span>
              </div>
              <ul className="space-y-2">
                {letter.examples.map((example) => (
                  <li key={example.id}>
                    <p className="text-sm font-medium text-gray-800">{example.word}</p>
                    {example.audioUrl && (
                      <audio controls preload="none" className="w-full">
                        Your browser does not support audio.
                      </audio>
                    )}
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