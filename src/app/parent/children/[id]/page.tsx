import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChildControls } from "@/components/parent/ChildControls";
import { ChildDataDownloadButton } from "@/components/parent/ChildDataDownloadButton";
import { ChildNotificationPreferences } from "@/components/parent/ChildNotificationPreferences";
import { ChildProfileForm } from "@/components/parent/ChildProfileForm";
import { ParentCard } from "@/components/parent/ParentCard";
import { ParentChildCertificates } from "@/components/parent/ParentChildCertificates";
import { ParentShell } from "@/components/parent/ParentShell";
import { AuthError } from "@/lib/auth/errors";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { requireParentPageUser } from "@/lib/parent/page";
import { getEligibilityPolicy } from "@/lib/parent/policy";
import { getChild, getParentChildCertificates, listSchoolClasses } from "@/services/parent";

export const metadata: Metadata = {
  title: "Child profile",
};

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function ChildDetailPage({ params }: Context) {
  const user = await requireParentPageUser();
  const { id } = await params;

  let child;
  try {
    child = await getChild(user.id, id);
  } catch (error) {
    if (error instanceof AuthError && error.code === "not_found") {
      notFound();
    }
    throw error;
  }

  const [policy, classes, certificates] = await Promise.all([
    getEligibilityPolicy(),
    listSchoolClasses(),
    getParentChildCertificates(user.id, child.id),
  ]);
  const look = avatarLook(child.avatarId);

  return (
    <ParentShell
      user={user}
      eyebrow="Child profile"
      title={`${child.firstName}'s learning space`}
      description="Manage profile details, access, permissions and security from one place."
      wide
    >
      <ParentCard title="Profile overview" icon={undefined}>
        <div className="flex flex-wrap items-center gap-4">
          <span className={`flex size-16 items-center justify-center rounded-2xl bg-linear-to-br ${look.gradient} text-3xl ring-2 ${look.ring}`}>
            {look.emoji}
          </span>
          <div>
            <p className="text-lg font-semibold text-foreground">{child.firstName} {child.lastName ?? ""}</p>
            <p className="text-sm text-muted-foreground">{child.ageGroup.name} · Age {child.ageYears} · {child.schoolClass}</p>
            <p className="mt-1 text-xs text-muted-foreground">Username {child.username} · Added {formatDate(child.createdAt)}</p>
          </div>
          <ChildDataDownloadButton href={`/api/parent/children/${child.id}/export`} />
        </div>
      </ParentCard>

      <ParentChildCertificates certificates={certificates} />

      {/* Stacked rather than two-column: the profile form already has its own
          side panel, so a second column squeezed every input. */}
      <ChildProfileForm child={child} minAge={policy.minAge} maxAge={policy.maxAge} classes={classes} />
      <ChildNotificationPreferences childId={child.id} childName={child.firstName} />
      <ChildControls child={child} />
    </ParentShell>
  );
}
