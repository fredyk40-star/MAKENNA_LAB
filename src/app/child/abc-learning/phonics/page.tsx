import Link from "next/link";
import type { Metadata } from "next";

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
        <h1 className="text-2xl font-bold text-indigo-800">Phonics &amp; Letter Sounds</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>
      <p className="mb-4 text-gray-700">Press play to hear each sound, then say the word along with it.</p>

      {rows.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No phonics recordings have been added yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((letter) => (
            <div key={letter.id} className="rounded-lg bg-white bg-opacity-80 p-4 shadow">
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
                    <audio controls preload="none" src={example.audioUrl ?? undefined} className="w-full">
                      Your browser does not support audio.
                    </audio>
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
