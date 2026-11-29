import type { Metadata } from "next";

import { KgDashboard } from "@/components/kg/KgDashboard";
import { StudentShell } from "@/components/student/StudentShell";
import { KG_LEVELS } from "@/lib/kg/curriculum";
import { resolveKgLevel } from "@/lib/kg/level";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "KG Learning Lab" };
export const dynamic = "force-dynamic";

export default async function StudentKgPage() {
  const identity = await requireStudentPageUser();
  const [levelId, data] = await Promise.all([
    resolveKgLevel(identity),
    getStudentDashboard(identity.id),
  ]);
  const level = KG_LEVELS[levelId];

  return (
    <StudentShell
      identity={identity}
      eyebrow="KG Learning Lab"
      title={`Welcome to ${level.shortName}!`}
      description="Your kindergarten classroom. Choose an area, take on today's challenge and see how far you have come."
      stats={{ level: data.stats.level, xpTotal: data.stats.xpTotal, stars: data.stats.stars }}
      wide
    >
      <KgDashboard level={level} data={data} />
    </StudentShell>
  );
}
