"use client";

import { useState } from "react";
import { FileBadge, Printer, X } from "lucide-react";

import { CertificateCanvas } from "@/components/shared/CertificateCanvas";
import { CertificateMediaChips } from "@/components/shared/CertificateMedia";
import { Modal } from "@/components/shared/Modal";
import type { StudentCertificateView } from "@/lib/student/dto";
import { formatDate } from "@/lib/parent/format";

export function ParentChildCertificates({
  certificates,
}: {
  certificates: StudentCertificateView[];
}) {
  const [active, setActive] = useState<StudentCertificateView | null>(null);

  return (
    <section className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5">
      <div className="mb-4 flex items-center gap-3">
        <FileBadge className="size-5 text-amber-600" aria-hidden />
        <div>
          <h2 className="font-semibold text-foreground">Star certificates</h2>
          <p className="text-sm text-foreground/55">
            View and print certificates {certificates.length ? "your child has earned" : "after your child earns one"}.
          </p>
        </div>
      </div>

      {certificates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-foreground/15 p-4 text-sm text-foreground/55">
          Certificates are awarded automatically for eligible learning achievements. Check back after your child completes a quiz.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {certificates.map((certificate) => (
            <li
              key={certificate.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-foreground/5 p-4"
            >
              <div>
                <p className="font-semibold text-foreground">{certificate.title}</p>
                <p className="mt-1 text-xs text-foreground/55">
                  Awarded {formatDate(certificate.issuedAt)} · {certificate.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(certificate)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300/30 px-3 py-2 text-sm font-semibold text-amber-600 transition hover:bg-amber-300/10"
              >
                <Printer className="size-4" aria-hidden />
                View / print
              </button>
            </li>
          ))}
        </ul>
      )}

      {active && (
        <Modal onClose={() => setActive(null)} labelledBy="parent-certificate-title">
          <div className="w-full max-w-4xl rounded-3xl border border-surface-border bg-surface p-4 shadow-2xl sm:p-5">
            <div className="no-print mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-foreground/45">Earned certificate</p>
                <h2 id="parent-certificate-title" className="text-base font-semibold text-foreground">
                  {active.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label="Close certificate"
                className="rounded-lg border border-surface-border p-2 text-foreground/60 transition hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <CertificateCanvas
              design={active.design}
              recipient={active.recipient}
              title={active.title}
              code={active.code}
              issuedAt={formatDate(active.issuedAt)}
            />
            <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3">
              <CertificateMediaChips items={active.design.media} />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-surface-border px-3.5 py-2 text-sm text-foreground/80 transition hover:text-foreground"
              >
                <Printer className="size-4" aria-hidden />
                Print / save as PDF
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
