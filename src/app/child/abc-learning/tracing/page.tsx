import Link from "next/link";
import type { Metadata } from "next";

import { listLetters } from "@/services/alphabet";
import { TracingBoard } from "@/components/child/TracingBoard";

export const metadata: Metadata = {
  title: "Tracing & Writing – ABC Learning World",
  description: "Practise writing alphabet letters with your finger or mouse",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function TracingPage() {
  const rows = await listLetters();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-indigo-800">Tracing &amp; Writing</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>
      <p className="mb-4 text-gray-700">Choose a letter, then trace it with your finger or mouse.</p>
      <TracingBoard
        letters={rows.map((letter) => ({
          id: letter.id,
          uppercase: letter.uppercase,
          lowercase: letter.lowercase,
          name: letter.name,
        }))}
      />
    </section>
  );
}
