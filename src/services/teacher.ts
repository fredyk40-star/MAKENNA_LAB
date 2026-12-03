import "server-only";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  classAssignments,
  classes,
  children,
  educationLevels,
  lessonProgress,
  lessons,
  studentLevels,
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

export type TeacherClassroom = {
  classroom: TeacherClass;
  roster: RosterChild[];
  assignments: ClassAssignment[];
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
