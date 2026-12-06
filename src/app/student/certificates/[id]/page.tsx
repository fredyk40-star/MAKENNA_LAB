import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CalendarDays, Hash } from "lucide-react";

import { CertificateCanvas } from "@/components/shared/CertificateCanvas";
import { CertificateMediaChips } from "@/components/shared/CertificateMedia";
import { CertificatePrintButton } from "@/components/student/CertificatePrintButton";
import { StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { formatDate } from "@/lib/parent/format";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentCertificate } from "@/services/student";

export const metadata: Metadata = { title: "Certificate" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function StudentCertificateDetailPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { id } = await params;
  const certificate = await getStudentCertificate(identity.id, id);
  const issued = formatDate(certificate.issuedAt);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Certificate"
      title={certificate.title}
      description="This certificate was earned by reaching a real learning milestone. You can print or save it as a PDF."
    >
      <div className="no-print">
        <Link
          href="/student/certificates"
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/10 px-3 py-2 text-sm text-foreground/70 transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to certificates
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <CertificateCanvas
            design={certificate.design}
            recipient={certificate.recipient}
            title={certificate.title}
            code={certificate.code}
            issuedAt={issued}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CertificateMediaChips items={certificate.design.media} />
            <CertificatePrintButton />
          </div>
        </div>

        <StudentCard title="Verification details" icon={BadgeCheck} tone="emerald">
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-foreground/40">
                <Hash className="size-3.5" aria-hidden /> Certificate code
              </dt>
              <dd className="mt-1 font-mono text-foreground">{certificate.code}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-foreground/40">
                <CalendarDays className="size-3.5" aria-hidden /> Issued
              </dt>
              <dd className="mt-1 text-foreground/80">{issued}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Awarded to</dt>
              <dd className="mt-1 text-foreground/80">{certificate.recipient}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Achievement</dt>
              <dd className="mt-1 text-foreground/80">{certificate.title}</dd>
            </div>
          </dl>
          <p className="mt-5 rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3 text-xs leading-relaxed text-foreground/55">
            This certificate was issued by MAKENNA LAB when the learner met the award criteria. The code above uniquely identifies this certificate.
          </p>
        </StudentCard>
      </div>
    </StudentShell>
  );
}
