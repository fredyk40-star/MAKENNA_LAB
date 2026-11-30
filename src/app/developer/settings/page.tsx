import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { PlatformMaintenance } from "@/components/developer/PlatformMaintenance";
import { SettingsManager } from "@/components/developer/SettingsManager";

export const metadata: Metadata = { title: "Settings | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperSettingsPage() {
  return (
    <DeveloperPage
      eyebrow="Platform configuration"
      title="Settings"
      description="Manage non-secret system settings and feature rollout flags."
    >
      <PlatformMaintenance />
      <SettingsManager />
    </DeveloperPage>
  );
}
