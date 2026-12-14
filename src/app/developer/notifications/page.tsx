import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { NotificationManager } from "@/components/developer/NotificationManager";

export const metadata: Metadata = { title: "Notifications | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperNotificationsPage() {
  return (
    <DeveloperPage
      eyebrow="Communication"
      title="Notifications"
      description="Send branded announcements to family and learner inboxes, with email copies and attachments."
    >
      <NotificationManager />
    </DeveloperPage>
  );
}
