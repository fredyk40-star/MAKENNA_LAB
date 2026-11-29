import type { Metadata } from "next";

import { AiSettingsClient } from "@/components/parent/AiSettingsClient";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { listChildren } from "@/services/parent";

export const metadata: Metadata = {
  title: "AI Tutor settings",
};

export const dynamic = "force-dynamic";

export default async function AiSettingsPage() {
  const user = await requireParentPageUser();
  const children = await listChildren(user.id);

  return (
    <ParentShell
      user={user}
      eyebrow="Parent controls"
      title="AI Tutor settings"
      description="Choose where the AI learning companion is available. Access is off by default and can be changed per child."
    >
      <AiSettingsClient initialChildren={children} />
    </ParentShell>
  );
}
