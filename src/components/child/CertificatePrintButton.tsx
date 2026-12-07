"use client";

import { Printer } from "lucide-react";

export function CertificatePrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110"
    >
      <Printer className="size-4" aria-hidden /> Print / save as PDF
    </button>
  );
}
