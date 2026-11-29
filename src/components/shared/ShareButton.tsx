"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export function ShareButton({
  title,
  text,
  url,
  className,
  label = "Share",
}: {
  title?: string;
  text?: string;
  url?: string;
  className?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const shareUrl = url ?? (typeof window !== "undefined" ? window.location.href : "");
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await (navigator as Navigator & { share: (data: ShareData) => Promise<void> }).share({
          title,
          text,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to clipboard copy.
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore; nothing to do.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className={`inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 ${className ?? ""}`}
    >
      <Share2 className="size-4" aria-hidden />
      {copied ? "Copied!" : label}
    </button>
  );
}
