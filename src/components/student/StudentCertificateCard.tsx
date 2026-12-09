"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, FileBadge, Printer, X } from "lucide-react";

import { CertificateCanvas } from "@/components/shared/CertificateCanvas";
import { CertificateMediaChips } from "@/components/shared/CertificateMedia";
import { Modal } from "@/components/shared/Modal";
import { formatDate } from "@/lib/parent/format";
import type { StudentCertificateView } from "@/lib/student/dto";

/** Student-facing certificate card: preview on the card, full sheet in a modal. */
export function StudentCertificateCard({ certificate }: { certificate: StudentCertificateView }) {
  const [open, setOpen] = useState(false);
  const issued = formatDate(certificate.issuedAt);

  return (
    <li className="rounded-2xl border border-amber-400/25 bg-linear-to-br from-amber-400/10 to-transparent p-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full rounded-xl text-left transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-label={`Open certificate ${certificate.code}`}
      >
        <CertificateCanvas
          design={certificate.design}
          recipient={certificate.recipient}
          title={certificate.title}
          code={certificate.code}
          issuedAt={issued}
        />
      </button>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-foreground/55">
          <FileBadge className="size-4 text-amber-600" aria-hidden />
          <span>Issued {issued}</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/student/certificates/${certificate.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-1.5 text-xs font-medium text-foreground/70 transition hover:text-foreground"
          >
            <ExternalLink className="size-3.5" aria-hidden /> Open
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-lg border border-amber-400/30 px-3 py-1.5 text-xs font-medium text-amber-600 transition hover:bg-amber-400/10"
          >
            View
          </button>
        </div>
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)}>
          <div className="w-full max-w-4xl rounded-3xl border border-surface-border bg-surface p-4 shadow-2xl sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-foreground/45">Certificate</p>
                <h2 className="text-base font-semibold text-foreground">{certificate.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close certificate"
                className="rounded-lg border border-surface-border p-2 text-foreground/60 transition hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <CertificateCanvas
              design={certificate.design}
              recipient={certificate.recipient}
              title={certificate.title}
              code={certificate.code}
              issuedAt={issued}
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <CertificateMediaChips items={certificate.design.media} />
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-2 rounded-xl border border-surface-border px-3.5 py-2 text-sm text-foreground/80 transition hover:text-foreground"
              >
                <Printer className="size-4" aria-hidden /> Print / save as PDF
              </button>
            </div>
          </div>
        </Modal>
      )}
    </li>
  );
}
