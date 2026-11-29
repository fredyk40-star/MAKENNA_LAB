import type { Metadata } from "next";
import { FileBadge } from "lucide-react";

import { StudentCertificateCard } from "@/components/student/StudentCertificateCard";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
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
      description="Certificates are issued automatically when you reach the award score on a quiz."
    >
      <StudentCard title="Earned certificates" icon={FileBadge} tone="emerald">
        {certificates.length === 0 ? (
          <EmptyState icon={FileBadge}>
            No certificates yet. Score well on a quiz to earn your first one.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {certificates.map((certificate) => (
              <StudentCertificateCard key={certificate.id} certificate={certificate} />
            ))}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
