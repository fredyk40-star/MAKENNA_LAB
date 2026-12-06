"use client";

import { Printer } from "lucide-react";

/** Opens the browser print dialog; "Save as PDF" is the download path. */
export function PrintButton({ label = "Download PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:bg-foreground/10"
    >
      <Printer className="size-4" aria-hidden /> {label}
    </button>
  );
}
