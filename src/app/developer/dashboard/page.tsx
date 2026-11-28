import type { Metadata } from "next";

import { DashboardOverview } from "@/components/developer/DashboardOverview";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "Overview | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperDashboardPage() {
  return (
    <DeveloperPage
      eyebrow="Super administration"
      title="Developer overview"
      description="Live platform totals and recent administrative activity from the MAKENNA LAB database."
    >
      <DashboardOverview />
    </DeveloperPage>
  );
}
