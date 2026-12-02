import type { Metadata } from "next";

import { ChildNotificationsInbox } from "@/components/child/ChildNotificationsInbox";
import { PushNotificationToggle } from "@/components/shared/PushNotificationToggle";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Updates about your learning, badges and challenges.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ChildNotificationsPage() {
  await requireChildPageUser();

  return (
    <main className="mx-auto max-w-3xl space-y-4 py-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Notifications</h1>
        <p className="text-sm text-foreground/60">
          Updates about your learning, badges and challenges.
        </p>
      </header>

      <section className="rounded-2xl border border-card-border bg-card p-4">
        <ChildNotificationsInbox />
      </section>

      <section className="rounded-2xl border border-card-border bg-card p-4">
        <h2 className="text-lg font-bold text-foreground">Push alerts</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Get notified when a new daily learning activity is ready, or when you earn a badge or finish a quiz.
        </p>
        <div className="mt-3">
          <PushNotificationToggle />
        </div>
      </section>
    </main>
  );
}
