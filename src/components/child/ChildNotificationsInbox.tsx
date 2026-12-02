"use client";

import { StudentNotificationsInbox } from "@/components/student/StudentNotificationsInbox";

/** Child-portal wrapper that keeps the inbox links inside the learning world. */
export function ChildNotificationsInbox() {
  return <StudentNotificationsInbox homeHref="/child/abc-learning" homeLabel="Back to learning" />;
}
