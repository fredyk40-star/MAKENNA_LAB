import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import {
  ATTEMPT_GRACE_SECONDS,
  COOLDOWN_STATUSES,
  LIMIT_STATUSES,
  isAttemptExpired,
  isStaleClaim,
} from "@/lib/assessment/attempt";
import { normaliseAnswer } from "@/lib/assessment/normalize";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  children,
  classes,
  contentStandards,
  curricula,
  curriculumSubjects,
  curriculumIndicators,
  questionMatches,
  questionOptions,
  questions,
  quizAttempts,
  quizClasses,
  quizzes,
  subjects,
  strands,
  subStrands,
  studentAnswers,
} from "@/lib/db/schema";
import { assertPermission, assertVisible } from "@/lib/student/access";
import { visibleQuizCondition } from "@/lib/student/visibility";
import type {
  CertificateItem,
  QuestionResultDto,
  QuizAttemptDto,
  QuizAttemptQuestionDto,
  QuizResult,
  StudentIdentity,
} from "@/lib/student/dto";
import type { DeveloperQuizQuestions } from "@/lib/developer/dto";
import { nextCopyCode } from "@/lib/developer/quiz-copy";
import type {
  QuizAnswerInput as ValidatedAnswer,
  QuizBuilderInput as ValidatedQuizBuilderInput,
  QuizQuestionBuilderInput,
  QuizStartInput,
  QuizSubmitInput,
  QuizTaxonomyUpdateInput,
} from "@/lib/validation/assessment";
import {
  quizQuestionBuilderSchema,
  quizQuestionsSchema,
} from "@/lib/validation/assessment";
import {
  awardReward,
  evaluateBadges,
  evaluateDailyChallenges,
  issueCertificateForQuiz,
  touchStreak,
  unlockLegacyAchievement,
} from "@/services/rewards";
import { notifyChild } from "@/services/student-notifications";
import { notifyParentOfChildActivity } from "@/services/parent-notifications";
import { publishedContentChildUrl } from "@/lib/notifications/publish";
import { publishEventKey } from "@/lib/notifications/idempotency";
import { notifyPublishedContent, resolveAllParentAudience } from "@/services/content-notifications";

/**
 * Phase 11 assessment engine.
 *
 * Question order, option order and timer start are fixed on the server when an
 * attempt begins. The browser only sends answers; scoring, grading and all
 * reward issue decisions happen here.
 */

type IssuedLayoutItem = {
  questionId: string;
  optionIds: string[];
  matches: Array<{ promptText: string; choices: string[] }>;
};

type StoredResult = QuizResult & { details: QuestionResultDto[]; recommendations: string[] };

type QuestionRow = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  questionType: string;
  marks: number;
};

type OptionRow = { id: string; questionId: string; content: string; isCorrect: boolean };
type MatchRow = { id: string; questionId: string; promptText: string; answerText: string };

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function asObject(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

function parseLayout(value: unknown): IssuedLayoutItem[] {
  const parsed = asObject(value);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      questionId: String(item.questionId ?? ""),
      optionIds: Array.isArray(item.optionIds) ? item.optionIds.map(String) : [],
      matches: Array.isArray(item.matches)
        ? item.matches
            .filter((match): match is Record<string, unknown> => Boolean(match) && typeof match === "object")
            .map((match) => ({
              promptText: String(match.promptText ?? ""),
              choices: Array.isArray(match.choices) ? match.choices.map(String) : [],
            }))
        : [],
    }))
    .filter((item) => item.questionId);
}

function parseResult(value: unknown): StoredResult | null {
  const parsed = asObject(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const raw = parsed as Record<string, unknown>;
  if (typeof raw.score !== "number") return null;
  return raw as unknown as StoredResult;
}

const normalise = normaliseAnswer;

async function quizById(quizId: string) {
  const [quiz] = await db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
  return quiz ?? null;
}

async function questionsForQuiz(quizId: string): Promise<QuestionRow[]> {
  return db
    .select({
      id: questions.id,
      position: questions.position,
      prompt: questions.prompt,
      explanation: questions.explanation,
      questionType: questions.questionType,
      marks: questions.marks,
    })
    .from(questions)
    .where(eq(questions.quizId, quizId))
    .orderBy(asc(questions.position));
}

async function optionsForQuestions(questionIds: string[]): Promise<OptionRow[]> {
  if (!questionIds.length) return [];
  return db
    .select({
      id: questionOptions.id,
      questionId: questionOptions.questionId,
      content: questionOptions.content,
      isCorrect: questionOptions.isCorrect,
    })
    .from(questionOptions)
    .where(inArray(questionOptions.questionId, questionIds))
    .orderBy(asc(questionOptions.position));
}

async function matchesForQuestions(questionIds: string[]): Promise<MatchRow[]> {
  if (!questionIds.length) return [];
  return db
    .select({
      id: questionMatches.id,
      questionId: questionMatches.questionId,
      promptText: questionMatches.promptText,
      answerText: questionMatches.answerText,
    })
    .from(questionMatches)
    .where(inArray(questionMatches.questionId, questionIds))
    .orderBy(asc(questionMatches.position));
}

export function validateQuestionConfig(question: QuizQuestionBuilderInput): void {
  const parsed = quizQuestionBuilderSchema.safeParse(question);
  if (!parsed.success) {
    throw new AuthError("invalid_input", parsed.error.issues[0]?.message ?? "The quiz question is invalid.");
  }
}

/** Validates every question plus the quiz-wide position and prompt uniqueness. */
function validateQuestionCollection(items: QuizQuestionBuilderInput[]): void {
  const parsed = quizQuestionsSchema.safeParse(items);
  if (!parsed.success) {
    throw new AuthError("invalid_input", parsed.error.issues[0]?.message ?? "The quiz questions are invalid.");
  }
}

type QuizTopicType = NonNullable<ValidatedQuizBuilderInput["curriculumTopicType"]>;
type QuizTopic = { id: string; type: QuizTopicType; name: string };

async function resolveQuizTopic(
  curriculumSubjectId: string,
  topicId: string | null | undefined,
  topicType: QuizTopicType | null | undefined,
): Promise<QuizTopic | null> {
  if (!topicId && !topicType) return null;
  if (!topicId || !topicType) {
    throw new AuthError("invalid_input", "Select a curriculum topic that belongs to the chosen subject.");
  }

  if (topicType === "strand") {
    const [topic] = await db
      .select({ id: strands.id, name: strands.name })
      .from(strands)
      .where(and(eq(strands.id, topicId), eq(strands.curriculumSubjectId, curriculumSubjectId)))
      .limit(1);
    if (!topic) return null;
    const [childTopic] = await db
      .select({ id: subStrands.id })
      .from(subStrands)
      .where(eq(subStrands.strandId, topicId))
      .limit(1);
    if (childTopic) {
      throw new AuthError("invalid_input", "Select the most specific available curriculum topic.");
    }
    return { id: topic.id, type: topicType, name: topic.name.slice(0, 120) };
  }

  if (topicType === "sub_strand") {
    const [topic] = await db
      .select({ id: subStrands.id, name: subStrands.name })
      .from(subStrands)
      .innerJoin(strands, eq(subStrands.strandId, strands.id))
      .where(and(eq(subStrands.id, topicId), eq(strands.curriculumSubjectId, curriculumSubjectId)))
      .limit(1);
    if (!topic) return null;
    const [childTopic] = await db
      .select({ id: curriculumIndicators.id })
      .from(curriculumIndicators)
      .innerJoin(contentStandards, eq(curriculumIndicators.contentStandardId, contentStandards.id))
      .where(eq(contentStandards.subStrandId, topicId))
      .limit(1);
    if (childTopic) {
      throw new AuthError("invalid_input", "Select the most specific available curriculum indicator.");
    }
    return { id: topic.id, type: topicType, name: topic.name.slice(0, 120) };
  }

  const [topic] = await db
    .select({
      id: curriculumIndicators.id,
      description: curriculumIndicators.description,
      code: curriculumIndicators.code,
    })
    .from(curriculumIndicators)
    .innerJoin(contentStandards, eq(curriculumIndicators.contentStandardId, contentStandards.id))
    .innerJoin(subStrands, eq(contentStandards.subStrandId, subStrands.id))
    .innerJoin(strands, eq(subStrands.strandId, strands.id))
    .where(and(eq(curriculumIndicators.id, topicId), eq(strands.curriculumSubjectId, curriculumSubjectId)))
    .limit(1);
  const name = (topic?.description?.trim() || topic?.code || "").slice(0, 120);
  return topic && name ? { id: topic.id, type: topicType, name } : null;
}

export async function validateQuizTaxonomyForSubject(
  curriculumSubjectId: string,
  topicId: string | null | undefined,
  topicType: QuizTopicType | null | undefined,
): Promise<QuizTopic | null> {
  const [curriculumSubject] = await db
    .select({ id: curriculumSubjects.id })
    .from(curriculumSubjects)
    .where(eq(curriculumSubjects.id, curriculumSubjectId))
    .limit(1);
  if (!curriculumSubject) {
    throw new AuthError("invalid_input", "Select a curriculum subject that exists.");
  }
  return resolveQuizTopic(curriculumSubjectId, topicId, topicType);
}

export async function getQuizClassTargets(quizId: string): Promise<{ quizId: string; classIds: string[] }> {
  const [quiz] = await db.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
  if (!quiz) throw new AuthError("not_found", "Quiz not found.");
  const targets = await db
    .select({ classId: quizClasses.classId })
    .from(quizClasses)
    .where(eq(quizClasses.quizId, quizId));
  return { quizId, classIds: targets.map((target) => target.classId) };
}

export async function updateQuizClassTargets(
  quizId: string,
  requestedClassIds: string[],
): Promise<{ quizId: string; classIds: string[] }> {
  const [quiz] = await db.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
  if (!quiz) throw new AuthError("not_found", "Quiz not found.");

  const classIds = [...new Set(requestedClassIds)];
  if (classIds.length > 0) {
    const foundClasses = await db
      .select({ id: classes.id })
      .from(classes)
      .where(inArray(classes.id, classIds));
    if (foundClasses.length !== classIds.length) {
      throw new AuthError("invalid_input", "Select school classes that exist.");
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(quizClasses).where(eq(quizClasses.quizId, quizId));
    if (classIds.length > 0) {
      await tx.insert(quizClasses).values(classIds.map((classId) => ({ quizId, classId })));
    }
  });
  return { quizId, classIds };
}

/** Developer-authored quiz with fully validated question configuration. */
export async function createQuizWithQuestions(input: ValidatedQuizBuilderInput): Promise<{ id: string }> {
  if (input.minAge > input.maxAge) {
    throw new AuthError("invalid_input", "The minimum age cannot be greater than the maximum age.");
  }

  const topic = await validateQuizTaxonomyForSubject(
    input.curriculumSubjectId,
    input.curriculumTopicId,
    input.curriculumTopicType,
  );
  if ((input.curriculumTopicId || input.curriculumTopicType) && !topic) {
    throw new AuthError("invalid_input", "Select a curriculum topic that belongs to the chosen subject.");
  }

  const [existing] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(
      and(
        eq(quizzes.curriculumSubjectId, input.curriculumSubjectId),
        eq(quizzes.code, input.code),
      ),
    )
    .limit(1);
  if (existing) {
    throw new AuthError("invalid_input", "A quiz with that code already exists for this curriculum subject.");
  }

  const classIds = [...new Set(input.classIds)];
  if (classIds.length > 0) {
    const foundClasses = await db
      .select({ id: classes.id })
      .from(classes)
      .where(inArray(classes.id, classIds));
    if (foundClasses.length !== classIds.length) {
      throw new AuthError("invalid_input", "Select school classes that exist.");
    }
  }

  validateQuestionCollection(input.questions);

  const created = await db.transaction(async (tx) => {
    const [quiz] = await tx
      .insert(quizzes)
      .values({
        curriculumSubjectId: input.curriculumSubjectId,
        code: input.code,
        title: input.title,
        description: input.description ?? null,
        difficulty: input.difficulty,
        timeLimitSeconds: input.timeLimitSeconds,
        passingScore: input.passingScore,
        isPublished: input.isPublished,
        sortOrder: input.sortOrder,
        minAge: input.minAge,
        maxAge: input.maxAge,
        xpReward: input.xpReward,
        assessmentMode: input.assessmentMode,
        topic: topic?.name ?? input.topic ?? null,
        curriculumTopicId: topic?.id ?? null,
        curriculumTopicType: topic?.type ?? null,
        shuffleQuestions: input.shuffleQuestions,
        shuffleOptions: input.shuffleOptions,
        maxAttempts: input.maxAttempts,
        cooldownMinutes: input.cooldownMinutes,
      })
      .$returningId();

    await insertQuestionRows(tx, quiz.id, input.questions);
    if (classIds.length > 0) {
      await tx.insert(quizClasses).values(classIds.map((classId) => ({ quizId: quiz.id, classId })));
    }
    return { id: quiz.id };
  });
  if (input.isPublished) {
    try {
      const [publishedQuiz] = await db
        .select({
          subjectId: curriculumSubjects.subjectId,
          minAge: quizzes.minAge,
          maxAge: quizzes.maxAge,
          subjectMinAge: subjects.minAge,
          subjectMaxAge: subjects.maxAge,
        })
        .from(quizzes)
        .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
        .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
        .where(and(eq(quizzes.id, created.id), eq(subjects.isActive, true)))
        .limit(1);
      if (publishedQuiz) {
        await notifyPublishedContent({
          kind: "quiz",
          contentTitle: input.title,
          recipients: await resolveAllParentAudience(),
          childUrl: publishedContentChildUrl("quiz", created.id),
          subjectId: publishedQuiz.subjectId,
          contentId: created.id,
          minAge: Math.max(input.minAge, publishedQuiz.subjectMinAge),
          maxAge: Math.min(input.maxAge, publishedQuiz.subjectMaxAge),
          notifyParents: false,
          eventKey: publishEventKey("quiz", created.id),
        });
      }
    } catch (error) {
      console.error("[content-notifications] quiz publish dispatch failed", error);
    }
  }
  return created;
}

export async function getQuizTaxonomy(quizId: string) {
  const [quiz] = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      topic: quizzes.topic,
      curriculumSubjectId: quizzes.curriculumSubjectId,
      curriculumTopicId: quizzes.curriculumTopicId,
      curriculumTopicType: quizzes.curriculumTopicType,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quiz) throw new AuthError("not_found", "Quiz not found.");

  let strandId: string | null = null;
  let subStrandId: string | null = null;
  let indicatorId: string | null = null;
  if (quiz.curriculumTopicType === "strand") {
    strandId = quiz.curriculumTopicId;
  } else if (quiz.curriculumTopicType === "sub_strand" && quiz.curriculumTopicId) {
    const [subStrand] = await db
      .select({ strandId: subStrands.strandId })
      .from(subStrands)
      .where(eq(subStrands.id, quiz.curriculumTopicId))
      .limit(1);
    strandId = subStrand?.strandId ?? null;
    subStrandId = quiz.curriculumTopicId;
  } else if (quiz.curriculumTopicType === "indicator" && quiz.curriculumTopicId) {
    const [indicator] = await db
      .select({
        id: curriculumIndicators.id,
        subStrandId: contentStandards.subStrandId,
        strandId: strands.id,
      })
      .from(curriculumIndicators)
      .innerJoin(contentStandards, eq(curriculumIndicators.contentStandardId, contentStandards.id))
      .innerJoin(subStrands, eq(contentStandards.subStrandId, subStrands.id))
      .innerJoin(strands, eq(subStrands.strandId, strands.id))
      .where(eq(curriculumIndicators.id, quiz.curriculumTopicId))
      .limit(1);
    strandId = indicator?.strandId ?? null;
    subStrandId = indicator?.subStrandId ?? null;
    indicatorId = indicator?.id ?? null;
  }

  return { ...quiz, strandId, subStrandId, indicatorId };
}

export async function updateQuizTaxonomy(
  quizId: string,
  input: QuizTaxonomyUpdateInput,
): Promise<{ id: string; curriculumSubjectId: string; curriculumTopicId: string; curriculumTopicType: string; topic: string }> {
  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quiz) throw new AuthError("not_found", "Quiz not found.");

  const topic = await validateQuizTaxonomyForSubject(
    input.curriculumSubjectId,
    input.curriculumTopicId,
    input.curriculumTopicType,
  );
  if (!topic) {
    throw new AuthError("invalid_input", "Select a curriculum topic that belongs to the chosen subject.");
  }

  await db
    .update(quizzes)
    .set({
      curriculumSubjectId: input.curriculumSubjectId,
      curriculumTopicId: topic.id,
      curriculumTopicType: topic.type,
      topic: topic.name,
      updatedAt: new Date(),
    })
    .where(eq(quizzes.id, quizId));

  return {
    id: quizId,
    curriculumSubjectId: input.curriculumSubjectId,
    curriculumTopicId: topic.id,
    curriculumTopicType: topic.type,
    topic: topic.name,
  };
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Inserts the validated question, option and match rows inside a transaction. */
async function insertQuestionRows(
  tx: DbTransaction,
  quizId: string,
  items: QuizQuestionBuilderInput[],
): Promise<void> {
  for (const question of items) {
    const [row] = await tx
      .insert(questions)
      .values({
        quizId,
        position: question.position,
        prompt: question.prompt,
        explanation: question.explanation ?? null,
        questionType: question.questionType,
        marks: question.marks,
      })
      .$returningId();

    if (question.options.length) {
      await tx.insert(questionOptions).values(
        question.options.map((option, index) => ({
          questionId: row.id,
          position: index + 1,
          content: option.content,
          isCorrect: option.isCorrect,
        })),
      );
    }
    if (question.matches.length) {
      await tx.insert(questionMatches).values(
        question.matches.map((match, index) => ({
          questionId: row.id,
          position: index + 1,
          promptText: match.promptText,
          answerText: match.answerText,
        })),
      );
    }
  }
}

/** Returns quiz metadata and stored questions for the developer question editor. */
export async function getQuizQuestionsForDeveloper(quizId: string): Promise<DeveloperQuizQuestions> {
  const [quiz] = await db
    .select({
      id: quizzes.id,
      curriculumSubjectId: quizzes.curriculumSubjectId,
      code: quizzes.code,
      title: quizzes.title,
      isPublished: quizzes.isPublished,
      assessmentMode: quizzes.assessmentMode,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quiz) throw new AuthError("not_found", "Assessment not found.");

  const [attemptCount] = await db
    .select({ value: sqlCount() })
    .from(quizAttempts)
    .where(eq(quizAttempts.quizId, quizId));
  const attempts = Number(attemptCount?.value ?? 0);
  const rows = await questionsForQuiz(quizId);
  const questionIds = rows.map((row) => row.id);
  const [optionRows, matchRows] = await Promise.all([
    optionsForQuestions(questionIds),
    matchesForQuestions(questionIds),
  ]);

  return {
    quiz: { ...quiz, attempts, canEdit: attempts === 0 },
    questions: rows.map((question) => ({
      ...question,
      options: optionRows
        .filter((option) => option.questionId === question.id)
        .map((option) => ({ id: option.id, content: option.content, isCorrect: option.isCorrect })),
      matches: matchRows
        .filter((match) => match.questionId === question.id)
        .map((match) => ({ id: match.id, promptText: match.promptText, answerText: match.answerText })),
    })),
  };
}

/**
 * Replaces every question on a quiz. Attempt history references question and
 * option IDs, so replacement is only allowed before the first attempt.
 */
export async function replaceQuizQuestions(
  quizId: string,
  items: QuizQuestionBuilderInput[],
): Promise<DeveloperQuizQuestions> {
  validateQuestionCollection(items);

  await db.transaction(async (tx) => {
    const [quiz] = await tx
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(eq(quizzes.id, quizId))
      .limit(1);
    if (!quiz) throw new AuthError("not_found", "Assessment not found.");

    const [attemptCount] = await tx
      .select({ value: sqlCount() })
      .from(quizAttempts)
      .where(eq(quizAttempts.quizId, quizId));
    if (Number(attemptCount?.value ?? 0) > 0) {
      throw new AuthError(
        "invalid_input",
        "This quiz already has recorded attempts, so its questions cannot be replaced. Create a corrected quiz instead.",
      );
    }

    await tx.delete(questions).where(eq(questions.quizId, quizId));
    await insertQuestionRows(tx, quizId, items);
    await tx.update(quizzes).set({ updatedAt: new Date() }).where(eq(quizzes.id, quizId));
  });

  return getQuizQuestionsForDeveloper(quizId);
}

/**
 * Permanently removes recorded attempts for a quiz, optionally for one child.
 *
 * Deleting attempts frees the maximum-attempt allowance and unlocks question
 * editing. XP, badges and certificates already earned are left intact and are
 * deduplicated by reference key, so they are not awarded again.
 */
export async function resetQuizAttempts(
  quizId: string,
  childId?: string,
): Promise<{
  quizId: string;
  childId: string | null;
  attemptsDeleted: number;
  answersDeleted: number;
}> {
  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quiz) throw new AuthError("not_found", "Assessment not found.");

  const scopedChildId = childId ?? null;
  if (scopedChildId) {
    const [child] = await db
      .select({ id: children.id })
      .from(children)
      .where(eq(children.id, scopedChildId))
      .limit(1);
    if (!child) throw new AuthError("not_found", "Student not found.");
  }

  return db.transaction(async (tx) => {
    const scope = scopedChildId
      ? and(eq(quizAttempts.quizId, quizId), eq(quizAttempts.childId, scopedChildId))
      : eq(quizAttempts.quizId, quizId);
    const attemptRows = await tx
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(scope);
    const attemptIds = attemptRows.map((row) => row.id);
    if (attemptIds.length === 0) {
      return {
        quizId,
        childId: scopedChildId,
        attemptsDeleted: 0,
        answersDeleted: 0,
      };
    }

    const [answerCount] = await tx
      .select({ value: sqlCount() })
      .from(studentAnswers)
      .where(inArray(studentAnswers.quizAttemptId, attemptIds));
    await tx.delete(quizAttempts).where(inArray(quizAttempts.id, attemptIds));

    return {
      quizId,
      childId: scopedChildId,
      attemptsDeleted: attemptIds.length,
      answersDeleted: Number(answerCount?.value ?? 0),
    };
  });
}

/**
 * Copies a quiz and its questions into a fresh, unpublished draft. This is the
 * escape hatch when a quiz can no longer be edited because it has attempts.
 */
export async function duplicateQuizForDeveloper(quizId: string): Promise<{
  id: string;
  code: string;
  questionCount: number;
}> {
  const [source] = await db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
  if (!source) throw new AuthError("not_found", "Assessment not found.");

  const questionRows = await questionsForQuiz(quizId);
  const questionIds = questionRows.map((question) => question.id);
  const [optionRows, matchRows, codeRows] = await Promise.all([
    optionsForQuestions(questionIds),
    matchesForQuestions(questionIds),
    db
      .select({ code: quizzes.code })
      .from(quizzes)
      .where(eq(quizzes.curriculumSubjectId, source.curriculumSubjectId)),
  ]);

  const code = nextCopyCode(source.code, codeRows.map((row) => row.code));
  const items: QuizQuestionBuilderInput[] = questionRows.map((question) => ({
    position: question.position,
    prompt: question.prompt,
    explanation: question.explanation ?? undefined,
    questionType: question.questionType as QuizQuestionBuilderInput["questionType"],
    marks: question.marks,
    options: optionRows
      .filter((option) => option.questionId === question.id)
      .map((option) => ({ content: option.content, isCorrect: option.isCorrect })),
    matches: matchRows
      .filter((match) => match.questionId === question.id)
      .map((match) => ({ promptText: match.promptText, answerText: match.answerText })),
  }));

  return db.transaction(async (tx) => {
    const [copy] = await tx
      .insert(quizzes)
      .values({
        curriculumSubjectId: source.curriculumSubjectId,
        code,
        title: `${source.title} (copy)`.slice(0, 200),
        description: source.description,
        difficulty: source.difficulty,
        timeLimitSeconds: source.timeLimitSeconds,
        passingScore: source.passingScore,
        isPublished: false,
        sortOrder: source.sortOrder + 1,
        minAge: source.minAge,
        maxAge: source.maxAge,
        xpReward: source.xpReward,
        assessmentMode: source.assessmentMode,
        topic: source.topic,
        shuffleQuestions: source.shuffleQuestions,
        shuffleOptions: source.shuffleOptions,
        maxAttempts: source.maxAttempts,
        cooldownMinutes: source.cooldownMinutes,
      })
      .$returningId();

    await insertQuestionRows(tx, copy.id, items);
    return { id: copy.id, code, questionCount: items.length };
  });
}

async function buildAttemptDto(attemptId: string): Promise<QuizAttemptDto> {
  const [attempt] = await db.select().from(quizAttempts).where(eq(quizAttempts.id, attemptId)).limit(1);
  const quiz = attempt ? await quizById(attempt.quizId) : null;
  if (!attempt || !quiz) throw new AuthError("not_found", "This assessment is no longer available.");

  const layout = parseLayout(attempt.questionOrder);
  const questionIds = layout.map((item) => item.questionId);
  const questionRows = await questionsForQuiz(quiz.id);
  const optionRows = await optionsForQuestions(questionIds);
  const questionMap = new Map(questionRows.map((row) => [row.id, row]));
  const optionMap = new Map(optionRows.map((row) => [row.id, row]));

  const questionDtos: QuizAttemptQuestionDto[] = layout.flatMap((item) => {
    const question = questionMap.get(item.questionId);
    if (!question) return [];
    const options =
      question.questionType === "mcq" || question.questionType === "true_false"
        ? item.optionIds.flatMap((id) => {
            const option = optionMap.get(id);
            return option ? [{ id: option.id, content: option.content }] : [];
          })
        : [];
    const matches = item.matches.map((entry) => ({
      promptText: entry.promptText,
      choices: entry.choices,
    }));
    return [{
      id: question.id,
      position: question.position,
      prompt: question.prompt,
      explanation: null,
      questionType: question.questionType,
      marks: question.marks,
      options,
      matches,
      answerable: true,
    }];
  });

  return {
    attemptId: attempt.id,
    quizId: quiz.id,
    title: quiz.title,
    mode: attempt.mode,
    topic: quiz.topic,
    timeLimitSeconds: attempt.timeLimitSeconds,
    questionOrder: questionIds,
    questions: questionDtos,
    startedAt: attempt.startedAt.toISOString(),
    expiresAt: attempt.timeLimitSeconds
      ? new Date(attempt.startedAt.getTime() + attempt.timeLimitSeconds * 1000).toISOString()
      : null,
  };
}

/** Creates a server-owned attempt with a fixed question/option order and timer. */
export async function startQuizAttempt(
  identity: StudentIdentity,
  quizId: string,
  input: QuizStartInput,
): Promise<QuizAttemptDto> {
  assertPermission(identity, "quizzesEnabled");
  const [visibleQuiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
    .where(and(eq(quizzes.id, quizId), visibleQuizCondition(identity)))
    .limit(1);
  if (!visibleQuiz) throw new AuthError("not_found", "Assessment not found.");

  const quiz = await quizById(quizId);
  if (!quiz || !quiz.isPublished) throw new AuthError("not_found", "Assessment not found.");
  assertVisible(identity, quiz.minAge, quiz.maxAge);

  if (input.idempotencyKey) {
    const [existing] = await db
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.childId, identity.id), eq(quizAttempts.idempotencyKey, input.idempotencyKey)))
      .limit(1);
    if (existing) return buildAttemptDto(existing.id);
  }

  // Reopening the quiz should not create a second attempt while an earlier one
  // is still running: that would reset the timer and burn an allowance.
  const [active] = await db
    .select({
      id: quizAttempts.id,
      startedAt: quizAttempts.startedAt,
      timeLimitSeconds: quizAttempts.timeLimitSeconds,
    })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.childId, identity.id),
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.status, "in_progress"),
      ),
    )
    .orderBy(desc(quizAttempts.startedAt))
    .limit(1);
  if (active) {
    if (!isAttemptExpired(active.startedAt, active.timeLimitSeconds)) {
      return buildAttemptDto(active.id);
    }
    const expiredAt = new Date();
    await db
      .update(quizAttempts)
      .set({ status: "expired", completedAt: expiredAt, updatedAt: expiredAt })
      .where(and(eq(quizAttempts.id, active.id), eq(quizAttempts.status, "in_progress")));
  }

  const [attemptCount] = await db
    .select({ value: sqlCount() })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.childId, identity.id),
        eq(quizAttempts.quizId, quizId),
        inArray(quizAttempts.status, [...LIMIT_STATUSES]),
      ),
    );
  if (quiz.maxAttempts > 0 && Number(attemptCount?.value ?? 0) >= quiz.maxAttempts) {
    throw new AuthError("too_many_attempts", "You have used all attempts for this assessment. Ask your parent or teacher to try another one.");
  }
  if (quiz.cooldownMinutes > 0) {
    const [last] = await db
      .select({ startedAt: quizAttempts.startedAt })
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.childId, identity.id),
          eq(quizAttempts.quizId, quizId),
          inArray(quizAttempts.status, [...COOLDOWN_STATUSES]),
        ),
      )
      .orderBy(desc(quizAttempts.startedAt))
      .limit(1);
    if (last && Date.now() - last.startedAt.getTime() < quiz.cooldownMinutes * 60_000) {
      throw new AuthError("too_many_attempts", "Please wait a little before trying this assessment again.");
    }
  }

  const questionRows = await questionsForQuiz(quizId);
  if (!questionRows.length) throw new AuthError("not_found", "This assessment has no questions yet.");
  const selected = input.questionCount
    ? shuffled(questionRows).slice(0, Math.min(input.questionCount, questionRows.length)).sort((a, b) => a.position - b.position)
    : questionRows;
  const ordered = quiz.shuffleQuestions ? shuffled(selected) : selected;
  const optionRows = await optionsForQuestions(selected.map((row) => row.id));
  const matchRows = await matchesForQuestions(selected.map((row) => row.id));

  const layout: IssuedLayoutItem[] = ordered.map((question) => {
    const options = optionRows.filter((option) => option.questionId === question.id);
    const matches = matchRows.filter((match) => match.questionId === question.id);
    return {
      questionId: question.id,
      optionIds: (quiz.shuffleOptions ? shuffled(options) : options).map((option) => option.id),
      matches: (quiz.shuffleOptions ? shuffled(matches) : matches).map((match) => ({
        promptText: match.promptText,
        choices: quiz.shuffleOptions
          ? shuffled(matches.map((entry) => entry.answerText))
          : matches.map((entry) => entry.answerText),
      })),
    };
  });

  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      quizId,
      childId: identity.id,
      status: "in_progress",
      mode: input.mode,
      timeLimitSeconds: quiz.timeLimitSeconds,
      questionOrder: layout,
      idempotencyKey: input.idempotencyKey ?? null,
      startedAt: new Date(),
    })
    .$returningId();

  return buildAttemptDto(attempt.id);
}

function sqlCount() {
  // Kept in one place so the count select stays type-safe across drivers.
  return sql<number>`count(*)`;
}

async function gradeQuestion(input: {
  question: QuestionRow;
  answer: ValidatedAnswer | undefined;
  layout: IssuedLayoutItem | undefined;
  options: OptionRow[];
  matches: MatchRow[];
  topic: string | null;
}): Promise<QuestionResultDto> {
  const { question, answer, layout, options, matches, topic } = input;
  let isCorrect = false;
  let correctAnswer = "";
  let response = "";

  if (question.questionType === "mcq" || question.questionType === "true_false") {
    const correct = options.find((option) => option.isCorrect);
    correctAnswer = correct?.content ?? "";
    const selected = options.find((option) => option.id === answer?.optionId);
    response = selected?.content ?? "";
    isCorrect = Boolean(selected?.isCorrect && layout?.optionIds.includes(selected.id));
  } else if (question.questionType === "fill_blank" || question.questionType === "short_answer") {
    const correctOptions = options.filter((option) => option.isCorrect);
    correctAnswer = correctOptions.map((option) => option.content).join(" / ");
    response = answer?.responseText ?? "";
    isCorrect = correctOptions.some((option) => normalise(option.content) === normalise(response));
  } else if (question.questionType === "matching") {
    correctAnswer = matches.map((match) => `${match.promptText} → ${match.answerText}`).join(", ");
    const responses = answer?.responseData ?? {};
    const issuedPrompts = new Set(layout?.matches.map((match) => normalise(match.promptText)) ?? []);
    isCorrect =
      matches.length > 0 &&
      matches.every((match) => {
        const key = Object.keys(responses).find((entry) => normalise(entry) === normalise(match.promptText));
        return Boolean(key && issuedPrompts.has(normalise(key)) && normalise(responses[key] ?? "") === normalise(match.answerText));
      });
    response = Object.entries(responses).map(([key, value]) => `${key} → ${value}`).join(", ");
  }

  const explanation = question.explanation?.trim();
  return {
    questionId: question.id,
    position: question.position,
    prompt: question.prompt,
    questionType: question.questionType,
    isCorrect,
    marksAwarded: isCorrect ? question.marks : 0,
    marksAvailable: question.marks,
    explanation: explanation || null,
    correctAnswer,
    revision: `Review ${topic ?? "this topic"}: ${explanation || question.prompt}${response ? ` You answered: ${response}.` : ""}`,
  };
}

function asCertificate(value: { code: string; title: string; issuedAt: string } | null): CertificateItem | null {
  return value ? { id: value.code, code: value.code, title: value.title, issuedAt: value.issuedAt } : null;
}

function recommendationsFor(details: QuestionResultDto[], topic: string | null): string[] {
  const missed = details.filter((detail) => !detail.isCorrect);
  const recommendations = missed.slice(0, 3).map((detail) => detail.revision);
  if (missed.length > 3) recommendations.push(`Practise ${topic ?? "this topic"} with another short activity.`);
  if (!recommendations.length) recommendations.push(`Great work! Try a harder ${topic ?? "topic"} challenge next.`);
  return recommendations;
}

/**
 * Atomically moves an attempt into "grading" so only one submission can grade
 * and reward it. Stale claims from a crashed request may be retaken.
 */
async function claimAttemptForGrading(attempt: {
  id: string;
  status: string;
  updatedAt: Date;
}): Promise<boolean> {
  if (attempt.status === "grading" && !isStaleClaim(attempt.updatedAt)) return false;
  const claimable =
    attempt.status === "completed"
      ? ["completed"]
      : attempt.status === "grading"
        ? ["grading"]
        : ["in_progress"];
  const [result] = await db
    .update(quizAttempts)
    .set({ status: "grading", updatedAt: new Date() })
    .where(and(eq(quizAttempts.id, attempt.id), inArray(quizAttempts.status, claimable)));
  return Boolean(result?.affectedRows);
}

/** Grades a submitted attempt entirely on the server and issues rewards once. */
export async function submitQuizAttemptByIdentity(
  identity: StudentIdentity,
  attemptId: string,
  input: QuizSubmitInput,
): Promise<QuizResult> {
  assertPermission(identity, "quizzesEnabled");
  const [attempt] = await db.select().from(quizAttempts).where(eq(quizAttempts.id, attemptId)).limit(1);
  if (!attempt || attempt.childId !== identity.id) throw new AuthError("not_found", "Assessment attempt not found.");
  const quiz = await quizById(attempt.quizId);
  if (!quiz) throw new AuthError("not_found", "Assessment not found.");

  const storedResult = parseResult(attempt.resultData);
  if (attempt.status === "completed" && storedResult) {
    return { ...storedResult, xpAwarded: 0, starsAwarded: 0, duplicate: true };
  }
  if (attempt.status === "expired") {
    throw new AuthError("invalid_input", "This attempt expired. Start the assessment again.");
  }
  if (attempt.status === "grading" && !isStaleClaim(attempt.updatedAt)) {
    throw new AuthError("invalid_input", "Your answers are already being saved. Please wait a moment.");
  }

  const layout = parseLayout(attempt.questionOrder);
  const answerMap = new Map<string, ValidatedAnswer>();
  for (const answer of input.answers as ValidatedAnswer[]) {
    if (!layout.some((item) => item.questionId === answer.questionId)) {
      throw new AuthError("invalid_input", "That question is not part of this assessment.");
    }
    if (answerMap.has(answer.questionId)) {
      throw new AuthError("invalid_input", "Each question can only be answered once.");
    }
    answerMap.set(answer.questionId, answer);
  }
  for (const item of layout) {
    const issuedOptionIds = new Set(item.optionIds);
    const issuedPrompts = new Set(item.matches.map((match) => normalise(match.promptText)));
    const answer = answerMap.get(item.questionId);
    if (!answer) continue;
    if (answer.optionId && !issuedOptionIds.has(answer.optionId)) {
      throw new AuthError("invalid_input", "That answer option is not part of this assessment.");
    }
    if (answer.responseData) {
      for (const key of Object.keys(answer.responseData)) {
        if (!issuedPrompts.has(normalise(key))) {
          throw new AuthError("invalid_input", "That matching prompt is not part of this assessment.");
        }
      }
    }
  }

  const questionRows = await questionsForQuiz(quiz.id);
  const questionMap = new Map(questionRows.map((row) => [row.id, row]));
  const optionRows = await optionsForQuestions(layout.map((item) => item.questionId));
  const matchRows = await matchesForQuestions(layout.map((item) => item.questionId));
  const details: QuestionResultDto[] = [];
  for (const item of layout) {
    const question = questionMap.get(item.questionId);
    if (!question) continue;
    const result = await gradeQuestion({
      question,
      answer: answerMap.get(item.questionId),
      layout: item,
      options: optionRows.filter((option) => option.questionId === question.id),
      matches: matchRows.filter((match) => match.questionId === question.id),
      topic: quiz.topic,
    });
    details.push(result);
  }

  const elapsed = Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000);
  const timedOut = Boolean(
    attempt.timeLimitSeconds && elapsed > attempt.timeLimitSeconds + ATTEMPT_GRACE_SECONDS,
  );
  const totalMarks = details.reduce((sum, detail) => sum + detail.marksAvailable, 0);
  const earnedMarks = timedOut ? 0 : details.reduce((sum, detail) => sum + detail.marksAwarded, 0);
  const score = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;
  const passed = !timedOut && score >= quiz.passingScore;
  const correctAnswers = timedOut ? 0 : details.filter((detail) => detail.isCorrect).length;
  const durationSeconds = input.durationSeconds ?? elapsed;

  const claimed = await claimAttemptForGrading(attempt);
  if (!claimed) {
    const [current] = await db.select().from(quizAttempts).where(eq(quizAttempts.id, attempt.id)).limit(1);
    const finished = current ? parseResult(current.resultData) : null;
    if (current?.status === "completed" && finished) {
      return { ...finished, xpAwarded: 0, starsAwarded: 0, duplicate: true };
    }
    throw new AuthError("invalid_input", "Your answers are already being saved. Please wait a moment.");
  }

  let xpAwarded = 0;
  let starsAwarded = 0;
  let certificate: CertificateItem | null = null;
  const unlocked: Array<{ code: string; title: string }> = [];

  if (passed) {
    const priorPass = await db
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.childId, identity.id),
          eq(quizAttempts.quizId, quiz.id),
          eq(quizAttempts.status, "completed"),
        ),
      );
    const alreadyPassed = priorPass.some((row) => row.id !== attempt.id);
    if (!alreadyPassed) {
      const reward = await awardReward({
        childId: identity.id,
        actionKey: "quiz_pass",
        referenceType: "quiz",
        referenceId: quiz.id,
        referenceKey: `quiz:${identity.id}:${quiz.id}`,
        xp: quiz.xpReward,
        reason: "quiz_pass",
        enforceDailyCap: false,
      });
      xpAwarded = reward.xpAwarded;
      starsAwarded += reward.starsAwarded;
      if (await unlockLegacyAchievement(identity.id, "quiz-ace")) unlocked.push({ code: "quiz-ace", title: "Quiz Ace" });
    }
    await evaluateDailyChallenges(identity, "quiz");
  }

  if (score === 100 && !timedOut) {
    if (await unlockLegacyAchievement(identity.id, "perfect-score")) {
      unlocked.push({ code: "perfect-score", title: "Perfect Score" });
    }
  }

  if (!timedOut) {
    certificate = asCertificate(
      await issueCertificateForQuiz({
        childId: identity.id,
        quizId: quiz.id,
        score,
        title: `${quiz.title} mastery`,
      }),
    );
  }

  await touchStreak(identity.id);
  for (const badge of await evaluateBadges(identity.id, identity.ageYears)) {
    unlocked.push({ code: badge.code, title: badge.title });
  }

  const result: StoredResult = {
    attemptId: attempt.id,
    score,
    correctAnswers,
    totalQuestions: details.length,
    passed,
    xpAwarded,
    starsAwarded,
    certificate,
    timedOut,
    duplicate: false,
    details,
    recommendations: recommendationsFor(details, quiz.topic),
    badges: unlocked,
    mode: attempt.mode,
  };

  const answerRows = details.map((detail) => {
    const answer = answerMap.get(detail.questionId);
    return {
      quizAttemptId: attempt.id,
      questionId: detail.questionId,
      selectedOptionId: answer?.optionId ?? null,
      responseText: answer?.responseText?.slice(0, 2000) ?? null,
      responseData: answer?.responseData ?? null,
      isCorrect: detail.isCorrect,
      marksAwarded: detail.marksAwarded,
    };
  });

  const completedAt = new Date();
  await db.transaction(async (tx) => {
    if (answerRows.length) {
      await tx
        .insert(studentAnswers)
        .values(answerRows)
        .onDuplicateKeyUpdate({
          set: {
            selectedOptionId: sql`values(selected_option_id)`,
            responseText: sql`values(response_text)`,
            responseData: sql`values(response_data)`,
            isCorrect: sql`values(is_correct)`,
            marksAwarded: sql`values(marks_awarded)`,
          },
        });
    }
    await tx
      .update(quizAttempts)
      .set({
        status: "completed",
        score,
        timedOut,
        durationSeconds,
        submittedAt: completedAt,
        completedAt,
        updatedAt: completedAt,
        resultData: result,
      })
      .where(eq(quizAttempts.id, attempt.id));
  });

  void notifyChild({
    childId: identity.id,
    type: "quiz",
    title: passed ? "Quiz complete!" : "Quiz finished",
    body: `You scored ${result.score}%${xpAwarded > 0 ? ` · +${xpAwarded} XP` : ""}`,
    url: "/child/notifications",
    tag: "quiz",
  });

  if (passed) {
    void notifyParentOfChildActivity({
      childId: identity.id,
      type: "quiz",
      title: (childName) => `${childName} scored ${result.score}%`,
      body: `They finished the quiz${xpAwarded > 0 ? ` · +${xpAwarded} XP` : ""}`,
      tag: "quiz-milestone",
    });
  }

  return result;
}

/** Returns a completed attempt's stored result; never re-issues rewards. */
export async function getQuizAttemptResult(childId: string, attemptId: string): Promise<QuizResult | null> {
  const [attempt] = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.childId, childId)))
    .limit(1);
  if (!attempt || attempt.status !== "completed") return null;
  return parseResult(attempt.resultData);
}

export async function listQuizAttempts(childId: string, quizId: string) {
  const rows = await db
    .select({
      id: quizAttempts.id,
      score: quizAttempts.score,
      status: quizAttempts.status,
      mode: quizAttempts.mode,
      timedOut: quizAttempts.timedOut,
      startedAt: quizAttempts.startedAt,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.childId, childId), eq(quizAttempts.quizId, quizId)))
    .orderBy(quizAttempts.startedAt);
  return rows.map((row) => ({
    attemptId: row.id,
    score: row.score,
    status: row.status,
    mode: row.mode,
    timedOut: row.timedOut,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  }));
}
