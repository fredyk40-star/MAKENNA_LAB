import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { KgAreaView } from "@/components/kg/KgAreaView";
import { KG_LEVELS } from "@/lib/kg/curriculum";
import { resolveKgLevel } from "@/lib/kg/level";
import { requireStudentPageUser } from "@/lib/student/page";

export const metadata: Metadata = { title: "KG topic" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ area: string }> };

export default async function KgAreaPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { area: areaId } = await params;
  const levelId = await resolveKgLevel(identity);
  const level = KG_LEVELS[levelId];
  const area = level.areas.find((item) => item.id === areaId);
  if (!area) notFound();

  return <KgAreaView identity={identity} level={level} area={area} />;
}
