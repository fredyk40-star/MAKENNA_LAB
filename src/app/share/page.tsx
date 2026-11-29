import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Share2 } from "lucide-react";

import { SimplePage } from "@/components/shared/SimplePage";

export const metadata: Metadata = {
  title: "Shared with MAKENNA LAB",
};

export default async function SharePage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; text?: string; url?: string }>;
}) {
  const { title, text, url } = await searchParams;
  const hasContent = Boolean(title || text || url);

  return (
    <SimplePage eyebrow="Share" title="Shared with MAKENNA LAB">
      {hasContent ? (
        <div className="space-y-4 text-left">
          {title && (
            <p className="text-lg font-semibold text-foreground">{title}</p>
          )}
          {text && <p className="text-foreground/70">{text}</p>}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-sm font-semibold text-emerald-300 transition hover:bg-foreground/10"
            >
              <Share2 className="size-4" aria-hidden /> Open link
            </a>
          )}
        </div>
      ) : (
        <p>Nothing was shared. Open MAKENNA LAB to keep learning.</p>
      )}
      <div className="mt-6">
        <Link
          href="/student/dashboard"
          className="inline-flex h-12 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-6 text-base font-semibold text-foreground transition hover:bg-foreground/10"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden /> Back to dashboard
        </Link>
      </div>
    </SimplePage>
  );
}
