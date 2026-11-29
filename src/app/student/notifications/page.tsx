import type { Metadata } from "next";

import { StudentNotificationsInbox } from "@/components/student/StudentNotificationsInbox";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function StudentNotificationsPage() {
  const identity = await requireStudentPageUser();
  return (
    <StudentShell
      identity={identity}
      eyebrow="Notifications"
      title="Your notifications"
      description="Updates about your learning, badges and achievements."
      wide
    >
      <StudentNotificationsInbox />
    </StudentShell>
  );
}
