import type { Metadata } from "next";
import { BellRing } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { ParentNotificationsInbox } from "@/components/parent/ParentNotificationsInbox";
import { ParentShell } from "@/components/parent/ParentShell";
import { PushNotificationToggle } from "@/components/shared/PushNotificationToggle";
import { requireParentPageUser } from "@/lib/parent/page";
import { listParentNotifications } from "@/services/parent";

export const metadata: Metadata = {
  title: "Family notifications",
};

export const dynamic = "force-dynamic";

export default async function ParentNotificationsPage() {
  const user = await requireParentPageUser();
  const items = await listParentNotifications(user.id);

  return (
    <ParentShell
      user={user}
      eyebrow="Family notifications"
      title="Stay in the loop"
      description="Published lessons, quiz results, badges and rewards for your children — one calm place for the whole family."
      wide
    >
      <ParentNotificationsInbox initialItems={items} />
      <div className="max-w-3xl">
        <ParentCard title="Push alerts" description="Get phone alerts when your children make learning progress." icon={BellRing} tone="emerald">
          <PushNotificationToggle />
        </ParentCard>
      </div>
    </ParentShell>
  );
}
