import Link from "next/link";
import type { Metadata } from "next";

import { KaraokeReader } from "@/components/child/KaraokeReader";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export const metadata: Metadata = {
  title: "Read-Along Sentences – ABC Learning World",
  description: "Read short phonics sentences with word-by-word audio highlighting",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ReadAlongPage() {
  await requireChildPageUser();

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">Read-Along Sentences</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>
      <p className="mb-6 text-foreground/65">
        Follow the highlighted words as you read aloud.
      </p>
      <KaraokeReader />
    </section>
  );
}
