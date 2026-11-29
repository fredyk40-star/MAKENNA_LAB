import type { Metadata } from "next";

import { ParentAccountSettings } from "@/components/parent/ParentAccountSettings";
import { ParentShell } from "@/components/parent/ParentShell";
import { PushNotificationToggle } from "@/components/shared/PushNotificationToggle";
import { requireParentPageUser } from "@/lib/parent/page";

export const metadata: Metadata = {
  title: "Parent settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireParentPageUser();

  return (
    <ParentShell
      user={user}
      eyebrow="Account settings"
      title="Settings"
      description="Review your parent account information, security model and deletion request process."
    >
      <ParentAccountSettings user={user} />
      <div className="rounded-2xl border border-foreground/12 bg-foreground/5 p-5">
        <h2 className="text-lg font-semibold text-foreground">Push notifications</h2>
        <p className="mt-1 text-sm text-foreground/55">Get alerts for your children&apos;s activity and announcements.</p>
        <div className="mt-4">
          <PushNotificationToggle />
        </div>
      </div>
    </ParentShell>
  );
}
