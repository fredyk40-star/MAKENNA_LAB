import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  classes,
  curriculumSubjects,
  educationLevels,
  lessons,
  quizzes,
  subjectEducationLevels,
  subjects,
} from "@/lib/db/schema";

/** Levels may have no class rows yet; these are the Ghana placement bands. */
const FALLBACK_LEVEL_AGES: Record<string, [number, number]> = {
  kindergarten: [4, 6],
  kg: [4, 6],
  primary: [6, 12],
  jhs: [12, 15],
};

export type CoverageLevel = {
  id: string;
  code: string;
  name: string;
  minAge: number;
  maxAge: number;
};

export type CoverageCell = {
  levelId: string;
  displayName: string | null;
  available: boolean;
  lessonCount: number;
  quizCount: number;
};

export type CoverageSubject = {
  id: string;
  code: string;
  name: string;
  lessonCount: number;
  quizCount: number;
  cells: CoverageCell[];
};

export type ContentCoverage = {
  levels: CoverageLevel[];
  subjects: CoverageSubject[];
  totals: {
    lessons: number;
    quizzes: number;
    subjectsWithContent: number;
    subjectsWithoutContent: number;
  };
};

/** A lesson/quiz counts for a level when its age range overlaps the level's. */
export function overlapsAgeRange(
  contentMinAge: number,
  contentMaxAge: number,
  levelMinAge: number,
  levelMaxAge: number,
): boolean {
  return contentMinAge <= levelMaxAge && contentMaxAge >= levelMinAge;
}

export async function getContentCoverage(): Promise<ContentCoverage> {
  const [levelRows, classRows, subjectRows, profileRows, lessonRows, quizRows] = await Promise.all([
    db
      .select({ id: educationLevels.id, code: educationLevels.code, name: educationLevels.name, displayOrder: educationLevels.displayOrder })
      .from(educationLevels)
      .orderBy(asc(educationLevels.displayOrder), asc(educationLevels.name)),
    db
      .select({ levelId: classes.educationLevelId, minAge: classes.minAge, maxAge: classes.maxAge })
      .from(classes),
    db
      .select({ id: subjects.id, code: subjects.code, name: subjects.name, displayOrder: subjects.displayOrder })
      .from(subjects)
      .where(eq(subjects.isActive, true))
      .orderBy(asc(subjects.displayOrder), asc(subjects.name)),
    db
      .select({
        subjectId: subjectEducationLevels.subjectId,
        levelId: subjectEducationLevels.educationLevelId,
        displayName: subjectEducationLevels.displayName,
        isAvailable: subjectEducationLevels.isAvailable,
      })
      .from(subjectEducationLevels),
    db
      .select({
        subjectId: lessons.subjectId,
        minAge: lessons.minAge,
        maxAge: lessons.maxAge,
      })
      .from(lessons)
      .where(and(eq(lessons.isPublished, true), eq(lessons.status, "published"))),
    db
      .select({
        subjectId: curriculumSubjects.subjectId,
        minAge: quizzes.minAge,
        maxAge: quizzes.maxAge,
      })
      .from(quizzes)
      .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
      .where(eq(quizzes.isPublished, true)),
  ]);

  const ageBounds = new Map<string, { minAge: number; maxAge: number }>();
  for (const row of classRows) {
    if (row.minAge === null || row.maxAge === null) continue;
    const current = ageBounds.get(row.levelId);
    ageBounds.set(row.levelId, {
      minAge: current ? Math.min(current.minAge, row.minAge) : row.minAge,
      maxAge: current ? Math.max(current.maxAge, row.maxAge) : row.maxAge,
    });
  }

  const allLevels: CoverageLevel[] = levelRows.map((level) => {
    const bound = ageBounds.get(level.id);
    const fallback = FALLBACK_LEVEL_AGES[level.code] ?? [4, 15];
    return {
      id: level.id,
      code: level.code,
      name: level.name,
      minAge: bound?.minAge ?? fallback[0]!,
      maxAge: bound?.maxAge ?? fallback[1]!,
    };
  });
  // Imported catalogues can contain duplicate, unused levels (for example a
  // second "KG" alongside Kindergarten). Report only levels real classes use.
  const usedLevelIds = new Set(classRows.map((row) => row.levelId));
  const levels = (usedLevelIds.size > 0
    ? allLevels.filter((level) => usedLevelIds.has(level.id))
    : allLevels)
    .sort((a, b) => a.minAge - b.minAge);
  // Class ranges touch at the boundaries (Basic 6 ends at 12, JHS 1 starts at
  // 12). Cap each level at the next level's start so one lesson is not counted
  // twice for two adjacent levels.
  for (let index = 0; index < levels.length - 1; index += 1) {
    const current = levels[index]!;
    const next = levels[index + 1]!;
    if (next.minAge > current.minAge) {
      current.maxAge = Math.min(current.maxAge, next.minAge - 1);
    }
  }

  const profileByKey = new Map(
    profileRows.map((row) => [`${row.subjectId}:${row.levelId}`, row]),
  );
  const lessonsBySubject = new Map<string, typeof lessonRows>();
  for (const lesson of lessonRows) {
    const list = lessonsBySubject.get(lesson.subjectId) ?? [];
    list.push(lesson);
    lessonsBySubject.set(lesson.subjectId, list);
  }
  const quizzesBySubject = new Map<string, typeof quizRows>();
  for (const quiz of quizRows) {
    const list = quizzesBySubject.get(quiz.subjectId) ?? [];
    list.push(quiz);
    quizzesBySubject.set(quiz.subjectId, list);
  }

  let totalLessons = 0;
  let totalQuizzes = 0;
  let subjectsWithContent = 0;

  const coverageSubjects: CoverageSubject[] = subjectRows.map((subject) => {
    const subjectLessons = lessonsBySubject.get(subject.id) ?? [];
    const subjectQuizzes = quizzesBySubject.get(subject.id) ?? [];
    if (subjectLessons.length + subjectQuizzes.length > 0) subjectsWithContent += 1;
    totalLessons += subjectLessons.length;
    totalQuizzes += subjectQuizzes.length;

    const cells = levels.map((level) => {
      const profile = profileByKey.get(`${subject.id}:${level.id}`);
      return {
        levelId: level.id,
        displayName: profile?.displayName ?? null,
        available: profile?.isAvailable ?? true,
        lessonCount: subjectLessons.filter((lesson) =>
          overlapsAgeRange(lesson.minAge, lesson.maxAge, level.minAge, level.maxAge),
        ).length,
        quizCount: subjectQuizzes.filter((quiz) =>
          overlapsAgeRange(quiz.minAge, quiz.maxAge, level.minAge, level.maxAge),
        ).length,
      };
    });

    return {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      lessonCount: subjectLessons.length,
      quizCount: subjectQuizzes.length,
      cells,
    };
  });

  return {
    levels,
    subjects: coverageSubjects,
    totals: {
      lessons: totalLessons,
      quizzes: totalQuizzes,
      subjectsWithContent,
      subjectsWithoutContent: coverageSubjects.length - subjectsWithContent,
    },
  };
}
