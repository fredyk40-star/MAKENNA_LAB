import type { Metadata } from "next";
import { FileBadge } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { formatDate } from "@/lib/parent/format";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentCertificates } from "@/services/student";

export const metadata: Metadata = { title: "My certificates" };
export const dynamic = "force-dynamic";

export default async function StudentCertificatesPage() {
  const identity = await requireStudentPageUser();
  const certificates = await getStudentCertificates(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Celebrate progress"
      title="My certificates"
      description="Certificates are issued when you score 90% or higher on a quiz."
    >
      <StudentCard title="Earned certificates" icon={FileBadge} tone="emerald">
        {certificates.length === 0 ? (
          <EmptyState icon={FileBadge}>
            No certificates yet. Try a quiz and aim for 90% to earn your first one.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {certificates.map((certificate) => (
              <li key={certificate.id} className="rounded-2xl border border-amber-400/25 bg-linear-to-br from-amber-400/10 to-transparent p-5">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-200">
                  <FileBadge className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold text-foreground">{certificate.title}</h3>
                <p className="mt-1 text-xs text-foreground/50">Certificate {certificate.code}</p>
                <p className="mt-3 text-xs text-emerald-200">Issued {formatDate(certificate.issuedAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
