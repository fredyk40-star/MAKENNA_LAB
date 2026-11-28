import type { Metadata } from "next";

import { ParentAccountSettings } from "@/components/parent/ParentAccountSettings";
import { ParentShell } from "@/components/parent/ParentShell";
import { requirePortalUser } from "@/lib/parent/page";

export const metadata: Metadata = {
  title: "Parent settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requirePortalUser();

  return (
    <ParentShell
      user={user}
      eyebrow="Account settings"
      title="Settings"
      description="Review your parent account information, security model and deletion request process."
    >
      <ParentAccountSettings user={user} />
    </ParentShell>
  );
}
