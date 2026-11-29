import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";

import { KgMatchSortActivity } from "@/components/kg/KgMatchSortActivity";
import { StudentShell } from "@/components/student/StudentShell";
import { db } from "@/lib/db";
import { quizzes } from "@/lib/db/schema";
import { KG_LEVELS } from "@/lib/kg/curriculum";
import { resolveKgLevel } from "@/lib/kg/level";
import { buildMatchSortSession, kgMatchSortQuizCode } from "@/lib/kg/match-sort";
import { requireStudentPageUser } from "@/lib/student/page";
import { getChildLanguage } from "@/services/localization";

export const metadata: Metadata = { title: "KG Match & Sort" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ area: string; topic: string }> };

export default async function KgMatchSortPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { area: areaId, topic } = await params;
  const topicIndex = Number(topic);
  const levelId = await resolveKgLevel(identity);
  const level = KG_LEVELS[levelId];
  const area = level.areas.find((item) => item.id === areaId);
  const session = buildMatchSortSession(levelId, areaId, topicIndex);
  if (!area || !session || !identity.permissions.quizzesEnabled) notFound();

  const code = kgMatchSortQuizCode(levelId, areaId, topicIndex);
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
      description="Pair each item with its match, then let the app save your result."
    >
      <KgMatchSortActivity
        levelId={levelId}
        title={session.title}
        quizId={quiz.id}
        language={language}
        backHref={`/student/kg/${areaId}`}
      />
    </StudentShell>
  );
}
