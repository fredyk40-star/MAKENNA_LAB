import { describe, expect, it } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";

import {
  lessonClassTargetCondition,
  subjectEducationLevelCondition,
  visibleQuizCondition,
} from "@/lib/student/visibility";
import type { StudentIdentity } from "@/lib/student/dto";
import { ageGroupForAge } from "@/lib/parent/age";

function identity(overrides: Partial<StudentIdentity> = {}): StudentIdentity {
  const ageYears = overrides.ageYears ?? 10;
  return {
    id: "student-1",
    firstName: "Ama",
    lastName: null,
    username: "ama",
    ageYears,
    ageGroup: ageGroupForAge(ageYears),
    avatarId: "robot",
    schoolClass: "Basic 4",
    classId: "class-basic4",
    educationLevelId: "level-primary",
    learningInterests: [],
    consentVersion: "v1",
    permissions: { lessonsEnabled: true, quizzesEnabled: true, gamesEnabled: true, aiTutorEnabled: true },
    eligibility: { minAge: 5, maxAge: 15 },
    ...overrides,
  };
}

function compile(condition: ReturnType<typeof visibleQuizCondition>) {
  return new MySqlDialect().sqlToQuery(condition);
}

describe("student content visibility", () => {
  it("requires a targeted quiz to match both the learner's age and exact class", () => {
    const query = compile(visibleQuizCondition(identity()));

    expect(query.sql).toContain("`quizzes`.`min_age` <= ?");
    expect(query.sql).toContain("`quizzes`.`max_age` >= ?");
    expect(query.sql).toContain("`quiz_classes` as qc");
    expect(query.sql).toContain("qc.class_id = ?");
    expect(query.params).toContain("class-basic4");
    expect(query.params).toContain(10);
  });

  it("keeps untargeted quizzes age-based when the learner has no class", () => {
    const query = compile(visibleQuizCondition(
      identity({ classId: null, educationLevelId: null, schoolClass: "" }),
    ));

    expect(query.sql).toContain("`quizzes`.`min_age` <= ?");
    expect(query.sql).toContain("`quiz_classes` as qc");
    expect(query.sql).not.toContain("qc.class_id = ?");
    expect(query.params).not.toContain("class-basic4");
  });

  it("allows targeted lessons only through an exact class mapping", () => {
    const query = new MySqlDialect().sqlToQuery(lessonClassTargetCondition(identity()));

    expect(query.sql).toContain("`lesson_classes` as lc");
    expect(query.sql).toContain("lc.class_id = ?");
    expect(query.params).toContain("class-basic4");
  });

  it("preserves class-name matching for legacy profiles without a class ID", () => {
    const query = new MySqlDialect().sqlToQuery(
      lessonClassTargetCondition(identity({ classId: null })),
    );

    expect(query.sql).toContain("`classes` as c");
    expect(query.sql).toContain("lower(c.name) = lower(?)");
    expect(query.params).toContain("Basic 4");
  });

  it("applies subject level mappings only when a learner has an assigned education level", () => {
    const assigned = new MySqlDialect().sqlToQuery(subjectEducationLevelCondition(identity()));
    const unassigned = new MySqlDialect().sqlToQuery(
      subjectEducationLevelCondition(
        identity({ classId: null, educationLevelId: null, schoolClass: "" }),
      ),
    );

    expect(assigned.sql).toContain("`subject_education_levels` as sel");
    expect(assigned.sql).toContain("sel.education_level_id = ?");
    expect(assigned.params).toContain("level-primary");
    expect(unassigned.sql).toBe("true");
  });
});
