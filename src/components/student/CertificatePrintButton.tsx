"use client";

import { Printer } from "lucide-react";

export function CertificatePrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-2 rounded-xl border border-surface-border px-3.5 py-2 text-sm text-foreground/80 transition hover:text-foreground"
    >
      <Printer className="size-4" aria-hidden /> Print / save as PDF
    </button>
  );
}
