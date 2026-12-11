import { notFound } from "next/navigation";

import { GamesClient } from "@/components/student/GamesClient";
import { LessonClient } from "@/components/student/LessonClient";
import { QuizClient } from "@/components/student/QuizClient";
import { StudentNav } from "@/components/student/StudentNav";
import { AGE_GROUPS } from "@/lib/parent/age";
import type { LessonDetailDto, QuizDetailDto, StudentPermissions } from "@/lib/student/dto";
import type { GameItem } from "@/lib/student/dto";

export const dynamic = "force-dynamic";

const permissions: StudentPermissions = {
  lessonsEnabled: true,
  quizzesEnabled: true,
  gamesEnabled: true,
  aiTutorEnabled: true,
};

const quiz: QuizDetailDto = {
  id: "quiz-e2e-offline",
  subjectId: "subject-e2e",
  subjectName: "Mathematics",
  title: "Offline quiz check",
  description: "Test a saved quiz submission.",
  difficulty: 1,
  questionCount: 1,
  passingScore: 60,
  isNew: false,
  bestScore: null,
  attempts: 0,
  timeLimitSeconds: null,
  xpReward: 5,
  assessmentMode: "quiz",
  topic: null,
};

const game: GameItem = {
  id: "game-e2e-offline",
  code: "e2e-offline",
  title: "Offline game check",
  description: "Test a saved game submission.",
  gameType: "maths-challenge",
  rewardXp: 5,
  bestScore: null,
  plays: 0,
};

const lesson: LessonDetailDto = {
  id: "lesson-e2e-offline",
  subjectId: "subject-e2e",
  subjectName: "Mathematics",
  title: "Offline lesson check",
  description: "Test server verification after reconnecting.",
  difficulty: 1,
  estimatedMinutes: 5,
  xpReward: 10,
  status: "in_progress",
  progressPercent: 0,
  isNew: false,
  objectives: [],
  curriculum: [],
  sections: [],
  unassignedExercises: [
    {
      id: "550e8400-e29b-41d4-a716-446655440000",
      position: 1,
      prompt: "What is 2 + 2?",
      options: [],
      exerciseType: "single",
    },
  ],
};

export default async function StudentE2ePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  if (process.env.NODE_ENV === "production" || process.env.STUDENT_E2E_TEST !== "1") {
    notFound();
  }

  const { mode } = await searchParams;

  return (
    <main className="min-h-screen bg-background px-4 pb-28 pt-8 text-foreground">
      {mode === "nav" ? (
        <StudentNav permissions={permissions} variant="bottom" />
      ) : mode === "quiz" ? (
        <QuizClient quiz={quiz} ageGroup={AGE_GROUPS.young_discoverers} language="en" />
      ) : mode === "game" ? (
        <GamesClient
          catalog={{
            items: [game],
            total: 1,
            page: 1,
            pageSize: 24,
            totalPages: 1,
            types: [game.gameType],
            query: "",
            type: "",
            curatedOnly: true,
          }}
          ageGroup={AGE_GROUPS.young_discoverers}
        />
      ) : mode === "lesson" ? (
        <LessonClient lesson={lesson} ageGroup={AGE_GROUPS.young_discoverers} language="en" />
      ) : (
        <p>Unknown browser-test fixture.</p>
      )}
    </main>
  );
}
