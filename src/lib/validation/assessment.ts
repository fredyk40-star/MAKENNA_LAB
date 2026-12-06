import { z } from "zod";

import { normaliseAnswer } from "@/lib/assessment/normalize";
import { GAME_ENGINES, MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@/lib/games/catalog";

/** Phase 11 validation for assessments, educational games and reward rules. */

export const QUESTION_TYPES = ["mcq", "true_false", "fill_blank", "matching", "short_answer"] as const;
export const ASSESSMENT_MODES = ["quiz", "practice", "topic_assessment"] as const;
export const QUIZ_CURRICULUM_TOPIC_TYPES = ["strand", "sub_strand", "indicator"] as const;
export { GAME_ENGINES };

export const quizStartSchema = z.object({
  mode: z.enum(ASSESSMENT_MODES).default("quiz"),
  questionCount: z.number().int().min(1).max(100).optional(),
  idempotencyKey: z.string().trim().min(6).max(100).optional(),
});
export type QuizStartInput = z.infer<typeof quizStartSchema>;

export const quizAnswerInputSchema = z.object({
  questionId: z.string().min(1),
  optionId: z.string().min(1).optional(),
  responseText: z.string().trim().max(2000).optional(),
  responseData: z.record(z.string(), z.string()).optional(),
});
export type QuizAnswerInput = z.infer<typeof quizAnswerInputSchema>;

export const quizSubmitSchema = z.object({
  attemptId: z.string().min(1),
  answers: z.array(quizAnswerInputSchema).max(100),
  durationSeconds: z.number().int().min(0).max(7200).optional(),
  idempotencyKey: z.string().trim().min(6).max(100).optional(),
});
export type QuizSubmitInput = z.infer<typeof quizSubmitSchema>;

export const quizQuestionOptionSchema = z.object({
  content: z.string().trim().min(1).max(500),
  isCorrect: z.boolean().default(false),
});

export const quizQuestionMatchSchema = z.object({
  promptText: z.string().trim().min(1).max(500),
  answerText: z.string().trim().min(1).max(500),
});

export const quizQuestionBuilderSchema = z.object({
  position: z.number().int().min(1),
  prompt: z.string().trim().min(1).max(2000),
  explanation: z.string().trim().max(2000).optional(),
  questionType: z.enum(QUESTION_TYPES),
  marks: z.number().int().min(1).max(10).default(1),
  options: z.array(quizQuestionOptionSchema).max(10).default([]),
  matches: z.array(quizQuestionMatchSchema).max(10).default([]),
}).superRefine((question, context) => {
  if (question.questionType === "mcq" || question.questionType === "true_false") {
    if (question.options.length < 2) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choice questions need at least two options.",
      });
    }
    if (question.options.filter((option) => option.isCorrect).length !== 1) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Each choice question needs exactly one correct option.",
      });
    }
  } else if (question.questionType === "fill_blank" || question.questionType === "short_answer") {
    if (!question.options.some((option) => option.isCorrect)) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Text questions need at least one accepted answer.",
      });
    }
  } else if (question.questionType === "matching") {
    if (question.matches.length < 2) {
      context.addIssue({
        code: "custom",
        path: ["matches"],
        message: "Matching questions need at least two pairs.",
      });
    }
    const prompts = new Set(question.matches.map((match) => normaliseAnswer(match.promptText)));
    if (prompts.size !== question.matches.length) {
      context.addIssue({
        code: "custom",
        path: ["matches"],
        message: "Matching prompts must be unique.",
      });
    }
  }
});
export type QuizQuestionBuilderInput = z.infer<typeof quizQuestionBuilderSchema>;

export const quizQuestionsSchema = z.array(quizQuestionBuilderSchema).min(1).max(100).superRefine((items, context) => {
  const positions = new Set<number>();
  const prompts = new Set<string>();

  items.forEach((question, index) => {
    if (positions.has(question.position)) {
      context.addIssue({
        code: "custom",
        path: [index, "position"],
        message: "Question positions must be unique.",
      });
    }
    positions.add(question.position);

    const prompt = normaliseAnswer(question.prompt);
    if (prompts.has(prompt)) {
      context.addIssue({
        code: "custom",
        path: [index, "prompt"],
        message: "Question prompts must be unique.",
      });
    }
    prompts.add(prompt);
  });
});

export const quizBuilderSchema = z.object({
  curriculumSubjectId: z.string().min(1),
  curriculumTopicId: z.string().min(1).optional(),
  curriculumTopicType: z.enum(QUIZ_CURRICULUM_TOPIC_TYPES).optional(),
  code: z.string().trim().min(3).max(60).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(2000).optional(),
  difficulty: z.number().int().min(1).max(5).default(1),
  timeLimitSeconds: z.number().int().min(30).max(7200).nullable().default(null),
  passingScore: z.number().min(0).max(100).default(60),
  minAge: z.number().int().min(3).max(18).default(5),
  maxAge: z.number().int().min(3).max(18).default(15),
  xpReward: z.number().int().min(0).max(500).default(30),
  assessmentMode: z.enum(ASSESSMENT_MODES).default("quiz"),
  topic: z.string().trim().max(120).optional(),
  shuffleQuestions: z.boolean().default(false),
  shuffleOptions: z.boolean().default(false),
  maxAttempts: z.number().int().min(0).max(50).default(0),
  cooldownMinutes: z.number().int().min(0).max(1440).default(0),
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  classIds: z.array(z.string().trim().min(1).max(36)).max(100).default([]),
  questions: quizQuestionsSchema,
});
export type QuizBuilderInput = z.infer<typeof quizBuilderSchema>;

export const quizBuilderRequestSchema = quizBuilderSchema.extend({
  curriculumTopicId: z.string().min(1),
  curriculumTopicType: z.enum(QUIZ_CURRICULUM_TOPIC_TYPES),
});

export const quizTaxonomyUpdateSchema = z
  .object({
    curriculumSubjectId: z.string().trim().min(1).max(36),
    curriculumTopicId: z.string().trim().min(1).max(36),
    curriculumTopicType: z.enum(QUIZ_CURRICULUM_TOPIC_TYPES),
  });

export const quizClassTargetsSchema = z.object({
  classIds: z.array(z.string().trim().min(1).max(36)).max(100),
});

/** Scope for deleting recorded attempts; omit `childId` to reset every learner. */
export const quizAttemptResetSchema = z.object({
  childId: z.string().trim().min(1).max(36).optional(),
});
export type QuizAttemptResetInput = z.infer<typeof quizAttemptResetSchema>;
export type QuizTaxonomyUpdateInput = z.infer<typeof quizTaxonomyUpdateSchema>;

/** Replacement question set for the developer question editor. */
export const quizQuestionsUpdateSchema = z.object({
  questions: quizQuestionsSchema,
});
export type QuizQuestionsUpdateInput = z.infer<typeof quizQuestionsUpdateSchema>;

export const gameSessionStartSchema = z.object({
  clientSessionId: z.string().trim().min(6).max(100),
});
export type GameSessionStartInput = z.infer<typeof gameSessionStartSchema>;

export const gameAnswerSchema = z.object({
  itemId: z.string().min(1),
  response: z.union([z.string().trim().max(1000), z.array(z.string().trim().max(1000)).max(20)]),
});

export const gameSessionSubmitSchema = z.object({
  sessionId: z.string().min(1),
  answers: z.array(gameAnswerSchema).max(100),
  durationSeconds: z.number().int().min(0).max(7200).optional(),
});
export type GameSessionSubmitInput = z.infer<typeof gameSessionSubmitSchema>;

export const rewardRuleSchema = z.object({
  code: z.string().trim().min(3).max(60).regex(/^[a-z0-9_]+$/),
  actionKey: z.string().trim().min(3).max(60).regex(/^[a-z0-9_]+$/),
  description: z.string().trim().max(500).optional(),
  xpAmount: z.number().int().min(0).max(1000),
  starsAmount: z.number().int().min(0).max(100),
  maxPerDay: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const badgeCriteriaSchema = z.object({
  type: z.enum(["lesson_count", "quiz_count", "game_count", "streak", "xp_total", "perfect_score"]),
  threshold: z.number().int().min(1).max(10000).default(1),
});

export const badgeSchema = z.object({
  code: z.string().trim().min(3).max(60).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional(),
  iconName: z.string().trim().max(60).optional(),
  criteria: badgeCriteriaSchema,
  rewardXp: z.number().int().min(0).max(1000).default(0),
  rewardStars: z.number().int().min(0).max(100).default(0),
  minAge: z.number().int().min(3).max(18).default(5),
  maxAge: z.number().int().min(3).max(18).default(15),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const certificateTemplateSchema = z.object({
  code: z.string().trim().min(3).max(60).regex(/^[a-z0-9_]+$/),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(500).optional(),
  criteria: z.object({
    type: z.enum(["quiz_mastery", "perfect_score", "learning_milestone", "manual"]),
    score: z.number().min(0).max(100).optional(),
    lessons: z.number().int().min(1).optional(),
  }),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).default(0),
});

export const gameConfigSchema = z.object({
  engine: z.enum(GAME_ENGINES),
  instructions: z.string().trim().max(1000).optional(),
  questionCount: z.number().int().min(MIN_QUESTION_COUNT).max(MAX_QUESTION_COUNT).default(6),
  config: z.record(z.string(), z.unknown()).default({}),
});

/**
 * Developer-authored game configuration overrides. Every key is optional so a
 * game can keep its catalog defaults, and unknown keys are preserved for
 * engine-specific options instead of being silently dropped.
 */
export const gameConfigOverridesSchema = z
  .object({
    engine: z.enum(GAME_ENGINES).optional(),
    instructions: z.string().trim().max(1000).optional(),
    questionCount: z
      .number()
      .int()
      .min(MIN_QUESTION_COUNT)
      .max(MAX_QUESTION_COUNT)
      .optional(),
  })
  .catchall(z.unknown());
export type GameConfigOverrides = z.infer<typeof gameConfigOverridesSchema>;
