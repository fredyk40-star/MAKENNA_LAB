import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";

import { KgListenTapActivity } from "@/components/kg/KgListenTapActivity";
import { StudentShell } from "@/components/student/StudentShell";
import { db } from "@/lib/db";
import { quizzes } from "@/lib/db/schema";
import { KG_LEVELS } from "@/lib/kg/curriculum";
import { buildListenTapSession, kgListenTapQuizCode } from "@/lib/kg/listen-tap";
import { resolveKgLevel } from "@/lib/kg/level";
import { getChildLanguage } from "@/services/localization";
import { requireStudentPageUser } from "@/lib/student/page";

export const metadata: Metadata = { title: "KG Listen & Tap" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ area: string; topic: string }> };

export default async function KgListenTapPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { area: areaId, topic } = await params;
  const topicIndex = Number(topic);
  const levelId = await resolveKgLevel(identity);
  const level = KG_LEVELS[levelId];
  const area = level.areas.find((item) => item.id === areaId);
  const session = buildListenTapSession(levelId, areaId, topicIndex);
  if (!area || !session || !identity.permissions.quizzesEnabled) notFound();

  const code = kgListenTapQuizCode(levelId, areaId, topicIndex);
  const [quiz] = await db
    .select({
      id: quizzes.id,
      isPublished: quizzes.isPublished,
      minAge: quizzes.minAge,
      maxAge: quizzes.maxAge,
    })
    .from(quizzes)
    .where(eq(quizzes.code, code))
    .limit(1);
  if (
    !quiz?.isPublished ||
    identity.ageYears < quiz.minAge ||
    identity.ageYears > quiz.maxAge
  ) {
    notFound();
  }

  const language = await getChildLanguage(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow={`${level.shortName} · ${area.title}`}
      title={session.title}
      description="Hear the prompt, tap a card, and let the app save your result."
    >
      <KgListenTapActivity
        levelId={levelId}
        quizId={quiz.id}
        title={session.title}
        language={language}
        backHref={`/student/kg/${areaId}`}
      />
    </StudentShell>
  );
}
