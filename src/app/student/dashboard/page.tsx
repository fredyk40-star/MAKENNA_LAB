import type { Metadata } from "next";

import { StudentDashboardOverview } from "@/components/student/StudentDashboardOverview";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "Student dashboard" };
export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const identity = await requireStudentPageUser();
  const data = await getStudentDashboard(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="My learning dashboard"
      title={`Hello, ${identity.firstName}!`}
      description="Here is everything you have been working on. Pick up where you left off or try something new."
      stats={{
        level: data.stats.level,
        xpTotal: data.stats.xpTotal,
        stars: data.stats.stars,
      }}
      wide
    >
      <StudentDashboardOverview data={data} />
    </StudentShell>
  );
}
