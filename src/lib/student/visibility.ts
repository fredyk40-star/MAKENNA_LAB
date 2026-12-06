import { and, gte, lte, sql, type SQL, type SQLWrapper } from "drizzle-orm";

import {
  classes,
  lessonClasses,
  lessons,
  quizClasses,
  quizzes,
  subjectEducationLevels,
  subjects,
} from "@/lib/db/schema";
import type { StudentIdentity } from "@/lib/student/dto";

function ageCondition(minAge: SQLWrapper, maxAge: SQLWrapper, age: number): SQL {
  return and(lte(minAge, age), gte(maxAge, age))!;
}

export function studentDifficultyCap(identity: StudentIdentity): number {
  return identity.ageGroup.code === "little_explorers"
    ? 2
    : identity.ageGroup.code === "young_discoverers"
      ? 3
      : 5;
}

export function subjectEducationLevelCondition(identity: StudentIdentity): SQL {
  if (!identity.educationLevelId) return sql`true`;
  return sql`(
    not exists (
      select 1 from ${subjectEducationLevels} as sel
      where sel.subject_id = ${subjects.id}
    )
    or exists (
      select 1 from ${subjectEducationLevels} as sel
      where sel.subject_id = ${subjects.id}
        and sel.education_level_id = ${identity.educationLevelId}
        and sel.is_available = true
    )
  )`;
}

export function lessonClassTargetCondition(identity: StudentIdentity): SQL {
  const noTargets = sql`not exists (
    select 1 from ${lessonClasses} as lc where lc.lesson_id = ${lessons.id}
  )`;
  const schoolClass = identity.schoolClass.trim();
  if (!identity.classId && !schoolClass) return noTargets;
  const matchingClass = identity.classId
    ? sql`lc.class_id = ${identity.classId}`
    : sql`exists (
        select 1 from ${classes} as c
        where c.id = lc.class_id
          and (lower(c.name) = lower(${schoolClass}) or lower(c.code) = lower(${schoolClass}))
      )`;
  return sql`(
    ${noTargets}
    or exists (
      select 1 from ${lessonClasses} as lc
      where lc.lesson_id = ${lessons.id} and ${matchingClass}
    )
  )`;
}

export function quizClassTargetCondition(identity: StudentIdentity): SQL {
  const noTargets = sql`not exists (
    select 1 from ${quizClasses} as qc where qc.quiz_id = ${quizzes.id}
  )`;
  const schoolClass = identity.schoolClass.trim();
  if (!identity.classId && !schoolClass) return noTargets;
  const matchingClass = identity.classId
    ? sql`qc.class_id = ${identity.classId}`
    : sql`exists (
        select 1 from ${classes} as c
        where c.id = qc.class_id
          and (lower(c.name) = lower(${schoolClass}) or lower(c.code) = lower(${schoolClass}))
      )`;
  return sql`(
    ${noTargets}
    or exists (
      select 1 from ${quizClasses} as qc
      where qc.quiz_id = ${quizzes.id} and ${matchingClass}
    )
  )`;
}

export function visibleQuizCondition(identity: StudentIdentity): SQL {
  return and(
    sql`${quizzes.isPublished} = true`,
    ageCondition(quizzes.minAge, quizzes.maxAge, identity.ageYears),
    sql`${subjects.isActive} = true`,
    subjectEducationLevelCondition(identity),
    quizClassTargetCondition(identity),
  )!;
}
