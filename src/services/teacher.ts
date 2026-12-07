import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  classAssignments,
  classQuizAssignments,
  classes,
  children,
  curriculumSubjects,
  educationLevels,
  lessonProgress,
  lessons,
  quizAttempts,
  quizzes,
  studentLevels,
  subjects,
  teacherClassLinks,
} from "@/lib/db/schema";

/** Teacher-scoped classroom reads and assignment writes. */

export type TeacherClass = {
  id: string;
  name: string;
  levelName: string | null;
  childCount: number;
  averageProgress: number;
};

export type RosterChild = {
  id: string;
  firstName: string;
  avatarId: string;
  level: number;
  xpTotal: number;
  lessonsCompleted: number;
  lastActivityAt: string | null;
};

export type ClassAssignment = {
  id: string;
  lessonId: string;
  lessonTitle: string;
  subjectId: string;
  note: string | null;
  dueAt: string | null;
  createdAt: string;
  learnerStatus?: string;
  learnerProgressPercent?: number;
};

export type AssignableLesson = {
  id: string;
  title: string;
  subjectId: string;
};

export type AssignableQuiz = {
  id: string;
  title: string;
  curriculumSubjectId: string;
};

export type QuizAssignmentLearnerStatus = {
  childId: string;
  firstName: string;
  status: "not_started" | "in_progress" | "completed";
  score: number | null;
  completedAt: string | null;
};

export type QuizAssignment = {
  id: string;
  quizId: string;
  quizTitle: string;
  note: string | null;
  dueAt: string | null;
  createdAt: string;
  submitted: number;
  total: number;
  averageScore: number | null;
  overdue: boolean;
  learners: QuizAssignmentLearnerStatus[];
};

export type TeacherClassroom = {
  classroom: TeacherClass;
  roster: RosterChild[];
  assignments: ClassAssignment[];
  quizAssignments: QuizAssignment[];
};

async function requireLinkedClass(userId: string, classId: string): Promise<void> {
  const [link] = await db
    .select({ id: teacherClassLinks.id })
    .from(teacherClassLinks)
    .where(and(eq(teacherClassLinks.userId, userId), eq(teacherClassLinks.classId, classId)))
    .limit(1);
  if (!link) throw new AuthError("not_found", "Class not found.");
}

export async function listTeacherClasses(userId: string): Promise<TeacherClass[]> {
  const rows = await db
    .select({
      id: classes.id,
      name: classes.name,
      levelName: educationLevels.name,
    })
    .from(teacherClassLinks)
    .innerJoin(classes, eq(classes.id, teacherClassLinks.classId))
    .leftJoin(educationLevels, eq(educationLevels.id, classes.educationLevelId))
    .where(eq(teacherClassLinks.userId, userId))
    .orderBy(asc(classes.name));

  if (rows.length === 0) return [];

  const stats = await db
    .select({
      classId: children.classId,
      childCount: sql<number>`count(distinct ${children.id})`,
      averageProgress: sql<number>`coalesce(avg(${lessonProgress.progressPercent}), 0)`,
    })
    .from(children)
    .leftJoin(lessonProgress, eq(lessonProgress.childId, children.id))
    .where(and(eq(children.status, "active"), sql`${children.classId} is not null`))
    .groupBy(children.classId);

  return rows.map((row) => {
    const stat = stats.find((entry) => entry.classId === row.id);
    return {
      id: row.id,
      name: row.name,
      levelName: row.levelName,
      childCount: Number(stat?.childCount ?? 0),
      averageProgress: Math.round(Number(stat?.averageProgress ?? 0)),
    };
  });
}

export async function getTeacherClassroom(userId: string, classId: string): Promise<TeacherClassroom> {
  await requireLinkedClass(userId, classId);
  const [row] = await db
    .select({ id: classes.id, name: classes.name, levelName: educationLevels.name })
    .from(classes)
    .leftJoin(educationLevels, eq(educationLevels.id, classes.educationLevelId))
    .where(eq(classes.id, classId))
    .limit(1);
  if (!row) throw new AuthError("not_found", "Class not found.");

  const rosterRows = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      avatarId: children.avatarId,
      level: studentLevels.level,
      xpTotal: studentLevels.xpTotal,
    })
    .from(children)
    .leftJoin(studentLevels, eq(studentLevels.childId, children.id))
    .where(and(eq(children.classId, classId), eq(children.status, "active")))
    .orderBy(asc(children.firstName));

  const progressRows = await db
    .select({
      childId: lessonProgress.childId,
      lessonsCompleted: sql<number>`sum(case when ${lessonProgress.status} = 'completed' then 1 else 0 end)`,
      lastActivityAt: sql<Date | null>`max(${lessonProgress.updatedAt})`,
    })
    .from(lessonProgress)
    .innerJoin(children, eq(children.id, lessonProgress.childId))
    .where(eq(children.classId, classId))
    .groupBy(lessonProgress.childId);

  const assignmentRows = await db
    .select({
      id: classAssignments.id,
      lessonId: classAssignments.lessonId,
      lessonTitle: lessons.title,
      subjectId: lessons.subjectId,
      note: classAssignments.note,
      dueAt: classAssignments.dueAt,
      createdAt: classAssignments.createdAt,
    })
    .from(classAssignments)
    .innerJoin(lessons, eq(lessons.id, classAssignments.lessonId))
    .where(eq(classAssignments.classId, classId))
    .orderBy(desc(classAssignments.createdAt));

  const roster: RosterChild[] = rosterRows.map((child) => {
    const progress = progressRows.find((entry) => entry.childId === child.id);
    return {
      id: child.id,
      firstName: child.firstName,
      avatarId: child.avatarId,
      level: child.level ?? 1,
      xpTotal: child.xpTotal ?? 0,
      lessonsCompleted: Number(progress?.lessonsCompleted ?? 0),
      lastActivityAt: progress?.lastActivityAt ? new Date(progress.lastActivityAt).toISOString() : null,
    };
  });

  const quizAssignments = await listClassQuizAssignments(
    classId,
    roster.map((child) => ({ id: child.id, firstName: child.firstName })),
  );

  return {
    classroom: {
      id: row.id,
      name: row.name,
      levelName: row.levelName,
      childCount: roster.length,
      averageProgress: roster.length
        ? Math.round(roster.reduce((sum, child) => sum + child.lessonsCompleted, 0) / roster.length)
        : 0,
    },
    roster,
    assignments: assignmentRows.map((assignment) => ({
      ...assignment,
      dueAt: assignment.dueAt ?? null,
      createdAt: assignment.createdAt.toISOString(),
    })),
    quizAssignments,
  };
}

/** Published lessons a teacher may set for a class. */
export async function listAssignableLessons(classId: string): Promise<AssignableLesson[]> {
  const [row] = await db
    .select({ minAge: classes.minAge, maxAge: classes.maxAge })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);

  return db
    .select({ id: lessons.id, title: lessons.title, subjectId: lessons.subjectId })
    .from(lessons)
    .where(
      row?.minAge != null && row?.maxAge != null
        ? and(
            eq(lessons.isPublished, true),
            sql`${lessons.minAge} <= ${row.maxAge} and ${lessons.maxAge} >= ${row.minAge}`,
          )
        : eq(lessons.isPublished, true),
    )
    .orderBy(asc(lessons.title))
    .limit(100);
}

export async function assignLessonToClass(
  userId: string,
  classId: string,
  input: { lessonId: string; note?: string | null; dueAt?: string | null },
): Promise<void> {
  await requireLinkedClass(userId, classId);

  const [lesson] = await db
    .select({ id: lessons.id, isPublished: lessons.isPublished })
    .from(lessons)
    .where(eq(lessons.id, input.lessonId))
    .limit(1);
  if (!lesson || !lesson.isPublished) {
    throw new AuthError("not_found", "That lesson is not published.");
  }

  await db
    .insert(classAssignments)
    .values({
      classId,
      lessonId: input.lessonId,
      assignedBy: userId,
      note: input.note?.slice(0, 200) || null,
      dueAt: input.dueAt || null,
    })
    .onDuplicateKeyUpdate({
      set: {
        assignedBy: userId,
        note: input.note?.slice(0, 200) || null,
        dueAt: input.dueAt || null,
      },
    });
}

export async function removeClassAssignment(
  userId: string,
  classId: string,
  assignmentId: string,
): Promise<void> {
  await requireLinkedClass(userId, classId);
  await db
    .delete(classAssignments)
    .where(and(eq(classAssignments.id, assignmentId), eq(classAssignments.classId, classId)));
}

/** Assignments for the signed-in learner's linked class, if any. */
export async function listStudentClassAssignments(childId: string): Promise<ClassAssignment[]> {
  const [child] = await db
    .select({ classId: children.classId })
    .from(children)
    .where(eq(children.id, childId))
    .limit(1);
  if (!child?.classId) return [];

  const rows = await db
    .select({
      id: classAssignments.id,
      lessonId: classAssignments.lessonId,
      lessonTitle: lessons.title,
      subjectId: lessons.subjectId,
      note: classAssignments.note,
      dueAt: classAssignments.dueAt,
      createdAt: classAssignments.createdAt,
      learnerStatus: lessonProgress.status,
      learnerProgressPercent: lessonProgress.progressPercent,
    })
    .from(classAssignments)
    .innerJoin(lessons, eq(lessons.id, classAssignments.lessonId))
    .leftJoin(
      lessonProgress,
      and(
        eq(lessonProgress.lessonId, classAssignments.lessonId),
        eq(lessonProgress.childId, childId),
      ),
    )
    .where(and(eq(classAssignments.classId, child.classId), eq(lessons.isPublished, true)))
    .orderBy(desc(classAssignments.createdAt));

  return rows.map((row) => ({
    ...row,
    dueAt: row.dueAt ?? null,
    createdAt: row.createdAt.toISOString(),
    learnerStatus: row.learnerStatus ?? "not_started",
    learnerProgressPercent: row.learnerProgressPercent ?? 0,
  }));
}

/* ---------------------------------------------------------------- quizzes */

/** Published quizzes a teacher may set for a class, filtered to its age band. */
export async function listAssignableQuizzes(classId: string): Promise<AssignableQuiz[]> {
  const [row] = await db
    .select({ minAge: classes.minAge, maxAge: classes.maxAge })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);

  return db
    .select({ id: quizzes.id, title: quizzes.title, curriculumSubjectId: quizzes.curriculumSubjectId })
    .from(quizzes)
    .where(
      row?.minAge != null && row?.maxAge != null
        ? and(
            eq(quizzes.isPublished, true),
            sql`${quizzes.minAge} <= ${row.maxAge} and ${quizzes.maxAge} >= ${row.minAge}`,
          )
        : eq(quizzes.isPublished, true),
    )
    .orderBy(asc(quizzes.title))
    .limit(100);
}

type AttemptRow = {
  quizId: string;
  childId: string;
  status: string;
  score: number;
  completedAt: Date | null;
};

/** Best attempt per learner: a completed attempt, else the one in progress. */
function bestAttempt(attempts: AttemptRow[], quizId: string, childId: string): AttemptRow | null {
  const matches = attempts.filter((row) => row.quizId === quizId && row.childId === childId);
  if (matches.length === 0) return null;
  const completed = matches.filter((row) => row.status === "completed");
  if (completed.length > 0) {
    return completed.reduce((best, row) => (row.score > best.score ? row : best));
  }
  return matches.find((row) => row.status === "in_progress") ?? matches[0]!;
}

/** Quiz assignments for a class, with per-learner submission status. */
export async function listClassQuizAssignments(
  classId: string,
  roster: Array<{ id: string; firstName: string }>,
): Promise<QuizAssignment[]> {
  const rows = await db
    .select({
      id: classQuizAssignments.id,
      quizId: classQuizAssignments.quizId,
      quizTitle: quizzes.title,
      note: classQuizAssignments.note,
      dueAt: classQuizAssignments.dueAt,
      createdAt: classQuizAssignments.createdAt,
    })
    .from(classQuizAssignments)
    .innerJoin(quizzes, eq(quizzes.id, classQuizAssignments.quizId))
    .where(eq(classQuizAssignments.classId, classId))
    .orderBy(desc(classQuizAssignments.createdAt));

  if (rows.length === 0) return [];

  const quizIds = rows.map((row) => row.quizId);
  const childIds = roster.map((child) => child.id);
  const attempts =
    childIds.length > 0
      ? await db
          .select({
            quizId: quizAttempts.quizId,
            childId: quizAttempts.childId,
            status: quizAttempts.status,
            score: quizAttempts.score,
            completedAt: quizAttempts.completedAt,
          })
          .from(quizAttempts)
          .where(
            and(inArray(quizAttempts.quizId, quizIds), inArray(quizAttempts.childId, childIds)),
          )
      : [];

  const today = new Date().toISOString().slice(0, 10);

  return rows.map((row) => {
    const learners: QuizAssignmentLearnerStatus[] = roster.map((child) => {
      const attempt = bestAttempt(attempts, row.quizId, child.id);
      if (!attempt) {
        return { childId: child.id, firstName: child.firstName, status: "not_started", score: null, completedAt: null };
      }
      return {
        childId: child.id,
        firstName: child.firstName,
        status: attempt.status === "completed" ? "completed" : "in_progress",
        score: attempt.status === "completed" ? Math.round(attempt.score) : null,
        completedAt: attempt.completedAt ? attempt.completedAt.toISOString() : null,
      };
    });
    const scores = learners
      .map((learner) => learner.score)
      .filter((score): score is number => score !== null);

    return {
      id: row.id,
      quizId: row.quizId,
      quizTitle: row.quizTitle,
      note: row.note,
      dueAt: row.dueAt ?? null,
      createdAt: row.createdAt.toISOString(),
      submitted: scores.length,
      total: roster.length,
      averageScore: scores.length
        ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : null,
      overdue: Boolean(row.dueAt && row.dueAt < today && scores.length < roster.length),
      learners,
    };
  });
}

export async function assignQuizToClass(
  userId: string,
  classId: string,
  input: { quizId: string; note?: string | null; dueAt?: string | null },
): Promise<void> {
  await requireLinkedClass(userId, classId);

  const [quiz] = await db
    .select({ id: quizzes.id, isPublished: quizzes.isPublished })
    .from(quizzes)
    .where(eq(quizzes.id, input.quizId))
    .limit(1);
  if (!quiz || !quiz.isPublished) {
    throw new AuthError("not_found", "That quiz is not published.");
  }

  await db
    .insert(classQuizAssignments)
    .values({
      classId,
      quizId: input.quizId,
      assignedBy: userId,
      note: input.note?.slice(0, 200) || null,
      dueAt: input.dueAt || null,
    })
    .onDuplicateKeyUpdate({
      set: {
        assignedBy: userId,
        note: input.note?.slice(0, 200) || null,
        dueAt: input.dueAt || null,
      },
    });
}

export async function removeQuizAssignment(
  userId: string,
  classId: string,
  assignmentId: string,
): Promise<void> {
  await requireLinkedClass(userId, classId);
  await db
    .delete(classQuizAssignments)
    .where(and(eq(classQuizAssignments.id, assignmentId), eq(classQuizAssignments.classId, classId)));
}

export type StudentQuizAssignment = {
  id: string;
  quizId: string;
  quizTitle: string;
  note: string | null;
  dueAt: string | null;
  createdAt: string;
  status: "not_started" | "in_progress" | "completed";
  score: number | null;
};

/** Quiz assignments for the signed-in learner's linked class, if any. */
export async function listStudentQuizAssignments(childId: string): Promise<StudentQuizAssignment[]> {
  const [child] = await db
    .select({ classId: children.classId })
    .from(children)
    .where(eq(children.id, childId))
    .limit(1);
  if (!child?.classId) return [];

  const rows = await db
    .select({
      id: classQuizAssignments.id,
      quizId: classQuizAssignments.quizId,
      quizTitle: quizzes.title,
      note: classQuizAssignments.note,
      dueAt: classQuizAssignments.dueAt,
      createdAt: classQuizAssignments.createdAt,
      status: quizAttempts.status,
      score: quizAttempts.score,
      completedAt: quizAttempts.completedAt,
    })
    .from(classQuizAssignments)
    .innerJoin(quizzes, eq(quizzes.id, classQuizAssignments.quizId))
    .leftJoin(
      quizAttempts,
      and(eq(quizAttempts.quizId, classQuizAssignments.quizId), eq(quizAttempts.childId, childId)),
    )
    .where(and(eq(classQuizAssignments.classId, child.classId), eq(quizzes.isPublished, true)))
    .orderBy(desc(classQuizAssignments.createdAt));

  type JoinedRow = (typeof rows)[number];
  const attemptsByQuiz = new Map<string, JoinedRow[]>();
  for (const row of rows) {
    if (row.status === null) continue;
    attemptsByQuiz.set(row.quizId, [...(attemptsByQuiz.get(row.quizId) ?? []), row]);
  }

  // The left join repeats an assignment once per attempt, so collapse to one
  // entry per assignment id before choosing the learner's best attempt.
  const seen = new Set<string>();
  const assignments: StudentQuizAssignment[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);

    const attempts = attemptsByQuiz.get(row.quizId) ?? [];
    const completed = attempts.filter((attempt) => attempt.status === "completed");
    const best = completed.length
      ? completed.reduce((winner, attempt) => ((attempt.score ?? 0) > (winner.score ?? 0) ? attempt : winner))
      : attempts.find((attempt) => attempt.status === "in_progress") ?? null;

    assignments.push({
      id: row.id,
      quizId: row.quizId,
      quizTitle: row.quizTitle,
      note: row.note,
      dueAt: row.dueAt ?? null,
      createdAt: row.createdAt.toISOString(),
      status: best?.status === "completed" ? "completed" : best ? "in_progress" : "not_started",
      score: best?.status === "completed" ? Math.round(best.score ?? 0) : null,
    });
  }

  return assignments;
}

/* ------------------------------------------------------------- analytics */

export type TeacherLearnerAnalytics = {
  childId: string;
  firstName: string;
  avatarId: string;
  level: number;
  xpTotal: number;
  lessonsCompleted: number;
  quizzesTaken: number;
  averageQuizScore: number | null;
  lastActivityAt: string | null;
  atRisk: boolean;
};

export type TeacherSubjectAnalytics = {
  subjectId: string;
  subjectName: string;
  lessonsCompleted: number;
  quizzesTaken: number;
  averageQuizScore: number | null;
};

export type TeacherClassAnalytics = {
  classroom: TeacherClass;
  learners: TeacherLearnerAnalytics[];
  subjects: TeacherSubjectAnalytics[];
  summary: {
    learners: number;
    activeThisWeek: number;
    atRisk: number;
    averageQuizScore: number | null;
    lessonCompletions: number;
  };
};

/** Class-level mastery and engagement, rebuilt from lesson and quiz activity. */
export async function getTeacherClassAnalytics(
  userId: string,
  classId: string,
): Promise<TeacherClassAnalytics> {
  await requireLinkedClass(userId, classId);

  const [row] = await db
    .select({ id: classes.id, name: classes.name, levelName: educationLevels.name })
    .from(classes)
    .leftJoin(educationLevels, eq(educationLevels.id, classes.educationLevelId))
    .where(eq(classes.id, classId))
    .limit(1);
  if (!row) throw new AuthError("not_found", "Class not found.");

  const roster = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      avatarId: children.avatarId,
      level: studentLevels.level,
      xpTotal: studentLevels.xpTotal,
    })
    .from(children)
    .leftJoin(studentLevels, eq(studentLevels.childId, children.id))
    .where(and(eq(children.classId, classId), eq(children.status, "active")))
    .orderBy(asc(children.firstName));

  if (roster.length === 0) {
    return {
      classroom: { id: row.id, name: row.name, levelName: row.levelName, childCount: 0, averageProgress: 0 },
      learners: [],
      subjects: [],
      summary: { learners: 0, activeThisWeek: 0, atRisk: 0, averageQuizScore: null, lessonCompletions: 0 },
    };
  }

  const childIds = roster.map((child) => child.id);

  const lessonRows = await db
    .select({
      childId: lessonProgress.childId,
      subjectId: lessons.subjectId,
      subjectName: subjects.name,
      status: lessonProgress.status,
      updatedAt: lessonProgress.updatedAt,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
    .where(inArray(lessonProgress.childId, childIds));

  const quizRows = await db
    .select({
      childId: quizAttempts.childId,
      quizId: quizAttempts.quizId,
      score: quizAttempts.score,
      subjectId: subjects.id,
      subjectName: subjects.name,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
    .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .where(and(inArray(quizAttempts.childId, childIds), eq(quizAttempts.status, "completed")));

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const learners: TeacherLearnerAnalytics[] = roster.map((child) => {
    const childLessons = lessonRows.filter((entry) => entry.childId === child.id);
    const childQuizzes = quizRows.filter((entry) => entry.childId === child.id);
    const completedLessons = childLessons.filter((entry) => entry.status === "completed");
    const latest = [...childLessons.map((entry) => entry.updatedAt), ...childQuizzes.map((entry) => entry.completedAt)]
      .filter((value): value is Date => Boolean(value))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    return {
      childId: child.id,
      firstName: child.firstName,
      avatarId: child.avatarId,
      level: child.level ?? 1,
      xpTotal: child.xpTotal ?? 0,
      lessonsCompleted: completedLessons.length,
      quizzesTaken: childQuizzes.length,
      averageQuizScore: childQuizzes.length
        ? Math.round((childQuizzes.reduce((sum, entry) => sum + entry.score, 0) / childQuizzes.length) * 10) / 10
        : null,
      lastActivityAt: latest ? latest.toISOString() : null,
      atRisk: !latest || latest < weekAgo,
    };
  });

  const subjectMap = new Map<string, TeacherSubjectAnalytics>();
  for (const entry of lessonRows) {
    const current = subjectMap.get(entry.subjectId) ?? {
      subjectId: entry.subjectId,
      subjectName: entry.subjectName,
      lessonsCompleted: 0,
      quizzesTaken: 0,
      averageQuizScore: null,
    };
    if (entry.status === "completed") current.lessonsCompleted += 1;
    subjectMap.set(entry.subjectId, current);
  }

  const quizScoresBySubject = new Map<string, number[]>();
  for (const entry of quizRows) {
    const current = subjectMap.get(entry.subjectId) ?? {
      subjectId: entry.subjectId,
      subjectName: entry.subjectName,
      lessonsCompleted: 0,
      quizzesTaken: 0,
      averageQuizScore: null,
    };
    current.quizzesTaken += 1;
    subjectMap.set(entry.subjectId, current);
    quizScoresBySubject.set(entry.subjectId, [...(quizScoresBySubject.get(entry.subjectId) ?? []), entry.score]);
  }

  const subjectRows = [...subjectMap.values()]
    .map((subject) => {
      const scores = quizScoresBySubject.get(subject.subjectId) ?? [];
      return {
        ...subject,
        averageQuizScore: scores.length
          ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
          : null,
      };
    })
    .sort((a, b) => b.lessonsCompleted - a.lessonsCompleted);

  const scored = learners
    .map((learner) => learner.averageQuizScore)
    .filter((score): score is number => score !== null);

  return {
    classroom: {
      id: row.id,
      name: row.name,
      levelName: row.levelName,
      childCount: learners.length,
      averageProgress: learners.length
        ? Math.round(learners.reduce((sum, learner) => sum + learner.lessonsCompleted, 0) / learners.length)
        : 0,
    },
    learners,
    subjects: subjectRows,
    summary: {
      learners: learners.length,
      activeThisWeek: learners.filter((learner) => !learner.atRisk).length,
      atRisk: learners.filter((learner) => learner.atRisk).length,
      averageQuizScore: scored.length
        ? Math.round((scored.reduce((sum, score) => sum + score, 0) / scored.length) * 10) / 10
        : null,
      lessonCompletions: learners.reduce((sum, learner) => sum + learner.lessonsCompleted, 0),
    },
  };
}
