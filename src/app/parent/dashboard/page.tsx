import type { Metadata } from "next";

import { DashboardOverview } from "@/components/parent/DashboardOverview";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { getDashboardData } from "@/services/parent";

export const metadata: Metadata = {
  title: "Parent dashboard",
};

export const dynamic = "force-dynamic";

export default async function ParentDashboardPage() {
  const user = await requireParentPageUser();
  const data = await getDashboardData(user.id);

  return (
    <ParentShell
      user={user}
      eyebrow="Parent dashboard"
      title="Your MAKENNA LAB"
      description="Welcome to your family learning hub — profiles, progress, achievements and notifications in one secure place."
      wide
    >
      <DashboardOverview data={data} />
    </ParentShell>
  );
}
