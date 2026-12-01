import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listLetters } from "@/services/alphabet";
import { TracingBoard } from "@/components/child/TracingBoard";

export const metadata: Metadata = {
  title: "Tracing & Writing – ABC Learning World",
  description: "Trace letters with your finger or mouse",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function TracingPage() {
  await requireChildPageUser();
  const letters = await listLetters();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">
          Tracing &amp; Writing
        </h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {letters.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No letters have been added yet.
        </p>
      ) : (
        <TracingBoard letters={letters as { id: string; uppercase: string; lowercase: string; name: string }[]} />
      )}
    </section>
  );
}