import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { KgPronounceSpeakActivity } from "@/components/kg/KgPronounceSpeakActivity";
import { StudentShell } from "@/components/student/StudentShell";
import { KG_LEVELS } from "@/lib/kg/curriculum";
import { resolveKgLevel } from "@/lib/kg/level";
import { buildPronounceSpeakSession } from "@/lib/kg/pronounce-speak";
import { requireStudentPageUser } from "@/lib/student/page";
import { getChildLanguage } from "@/services/localization";

export const metadata: Metadata = { title: "KG Pronounce & Speak" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ area: string; topic: string }> };

export default async function KgPronounceSpeakPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { area: areaId, topic } = await params;
  const topicIndex = Number(topic);
  const levelId = await resolveKgLevel(identity);
  const level = KG_LEVELS[levelId];
  const area = level.areas.find((item) => item.id === areaId);
  const session = buildPronounceSpeakSession(levelId, areaId, topicIndex);
  if (!area || !session || !identity.permissions.lessonsEnabled) notFound();

  const language = await getChildLanguage(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow={`${level.shortName} · ${area.title}`}
      title={session.title}
      description="Say each word out loud and hear a model. This is practice only."
    >
      <KgPronounceSpeakActivity
        levelId={levelId}
        session={session}
        language={language}
        backHref={`/student/kg/${areaId}`}
      />
    </StudentShell>
  );
}
