import type { Metadata } from "next";

import { AnalyticsView } from "@/components/developer/AnalyticsView";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "Analytics | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAnalyticsPage() {
  return (
    <DeveloperPage
      eyebrow="Platform insights"
      title="Analytics"
      description="Fourteen-day activity trends, account totals and subject engagement from live data."
    >
      <AnalyticsView />
    </DeveloperPage>
  );
}
