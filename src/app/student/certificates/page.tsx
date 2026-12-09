import type { Metadata } from "next";
import { Award, FileBadge, Lock, Sparkles } from "lucide-react";

import { StudentCertificateCard } from "@/components/student/StudentCertificateCard";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentCertificateOpportunities, getStudentCertificates } from "@/services/student";

export const metadata: Metadata = { title: "My certificates" };
export const dynamic = "force-dynamic";

export default async function StudentCertificatesPage() {
  const identity = await requireStudentPageUser();
  const [certificates, opportunities] = await Promise.all([
    getStudentCertificates(identity.id),
    getStudentCertificateOpportunities(identity.id),
  ]);

  const locked = opportunities.filter((item) => !item.earned);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Celebrate progress"
      title="My certificates"
      description="Earn certificates by reaching learning milestones. Each certificate includes your name, achievement, date, and a verification code."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StudentCard title="Earned" icon={Award} tone="amber">
          <p className="text-3xl font-bold text-foreground">{certificates.length}</p>
          <p className="mt-1 text-xs text-foreground/55">Certificates you have earned</p>
        </StudentCard>
        <StudentCard title="Available" icon={Sparkles} tone="emerald">
          <p className="text-3xl font-bold text-foreground">{opportunities.length}</p>
          <p className="mt-1 text-xs text-foreground/55">Certificate milestones to aim for</p>
        </StudentCard>
        <StudentCard title="Next goal" icon={Lock} tone="violet">
          <p className="text-sm font-semibold text-foreground">{locked[0]?.title ?? "All certificates earned!"}</p>
          <p className="mt-1 text-xs text-foreground/55">{locked[0]?.progressLabel ?? "Great work — keep learning."}</p>
        </StudentCard>
      </div>

      <StudentCard title="Earned certificates" icon={FileBadge} tone="emerald">
        {certificates.length === 0 ? (
          <EmptyState icon={FileBadge}>
            No certificates yet. Finish lessons or reach a quiz score goal to earn your first one.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {certificates.map((certificate) => (
              <StudentCertificateCard key={certificate.id} certificate={certificate} />
            ))}
          </ul>
        )}
      </StudentCard>

      <StudentCard title="How to earn certificates" icon={Award} tone="default">
        {opportunities.length === 0 ? (
          <EmptyState icon={Award}>No certificate milestones are available right now.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {opportunities.map((item) => (
              <li
                key={item.templateId}
                className={`rounded-2xl border p-4 ${item.earned ? "border-emerald-400/25 bg-emerald-400/5" : "border-foreground/10 bg-foreground/[0.02]"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {item.earned ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600">Earned</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-foreground/15 bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/60">Locked</span>
                      )}
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    </div>
                    <p className="mt-1 text-sm text-foreground/65">{item.howToEarn}</p>
                    {item.description ? <p className="mt-1 text-xs text-foreground/45">{item.description}</p> : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-foreground">{item.progressPercent}%</p>
                    <p className="text-xs text-foreground/50">{item.progressLabel}</p>
                  </div>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-valuenow={item.progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={`${item.title} progress`}>
                  <div
                    className={`h-full rounded-full transition-all ${item.earned ? "bg-emerald-400" : "bg-amber-400"}`}
                    style={{ width: `${item.progressPercent}%` }}
                  />
                </div>
                {item.earned && item.earnedCertificateId ? (
                  <p className="mt-2 text-xs text-foreground/50">
                    Verification code: <span className="font-mono text-foreground/75">{item.certificateCode}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
