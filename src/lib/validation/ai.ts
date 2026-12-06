import { z } from "zod";

/** Phase 9 AI studio inputs and structured generator outputs. */

const id = z.string().trim().min(1).max(36);
const optionalId = z.string().trim().max(36).optional().or(z.literal(""));
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const questionTypeSchema = z.enum([
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "short_answer",
]);

export const generatedQuestionSchema = z.object({
  type: questionTypeSchema,
  prompt: text(3, 1000),
  options: z.array(text(1, 500)).min(2).max(6).optional(),
  correctAnswer: text(1, 500),
  explanation: text(1, 1000),
  marks: z.number().int().min(1).max(10).default(1),
});

export const lessonOutputSchema = z.object({
  title: text(3, 200),
  introduction: text(10, 3000),
  objectives: z
    .array(z.object({ text: text(5, 1000), indicatorText: text(5, 1000).optional() }))
    .min(2)
    .max(10),
  explanations: z
    .array(z.object({ heading: text(3, 200), content: text(10, 4000) }))
    .min(1)
    .max(10),
  examples: z
    .array(z.object({ scenario: text(5, 2000), working: text(5, 3000) }))
    .min(1)
    .max(10),
  activities: z
    .array(
      z.object({
        title: text(3, 200),
        instructions: text(10, 3000),
        durationMinutes: z.number().int().min(1).max(120),
      }),
    )
    .min(1)
    .max(8),
  summary: text(10, 3000),
  revisionQuestions: z
    .array(z.object({ prompt: text(3, 1000), answer: text(1, 2000) }))
    .min(2)
    .max(30),
  quizQuestions: z.array(generatedQuestionSchema).min(2).max(30),
});

export const quizOutputSchema = z
  .object({
    title: text(3, 200),
    introduction: text(10, 2000).optional(),
    questions: z.array(generatedQuestionSchema).min(5).max(20),
    summary: text(10, 2000).optional(),
  })
  .refine(
    (value) =>
      (["mcq", "true_false", "fill_blank", "matching", "short_answer"] as const).every((type) =>
        value.questions.some((question) => question.type === type),
      ),
    { message: "Include at least one MCQ, true/false, fill-in-the-blank, matching and short-answer question.", path: ["questions"] },
  );

export const materialOutputSchema = z.object({
  summary: text(10, 3000),
  worksheets: z
    .array(
      z.object({
        title: text(3, 200),
        instructions: text(10, 2000),
        items: z
          .array(z.object({ prompt: text(3, 1000), answer: text(1, 2000).optional() }))
          .min(1)
          .max(20),
      }),
    )
    .min(1)
    .max(8),
  revisionNotes: z
    .array(z.object({ title: text(3, 200), content: text(10, 4000) }))
    .min(1)
    .max(10),
  flashcards: z
    .array(z.object({ front: text(2, 1000), back: text(2, 2000) }))
    .min(2)
    .max(30),
  vocabulary: z
    .array(
      z.object({
        term: text(1, 200),
        definition: text(5, 2000),
        example: text(5, 2000).optional(),
      }),
    )
    .min(1)
    .max(20),
  additionalExamples: z
    .array(z.object({ prompt: text(3, 1000), explanation: text(5, 3000) }))
    .min(1)
    .max(15),
});

export const moderationOutputSchema = z.object({
  safe: z.boolean(),
  severity: z.enum(["low", "medium", "high"]),
  categories: z.array(text(2, 80)).max(12),
  reasons: z.array(text(3, 500)).max(12),
});

export const generationTypeSchema = z.enum(["lesson", "quiz", "material"]);

export const generationRequestSchema = z.object({
  type: generationTypeSchema,
  educationLevelId: optionalId,
  classId: optionalId,
  ageGroupId: id,
  subjectId: id,
  curriculumSubjectId: optionalId,
  strandId: optionalId,
  subStrandId: optionalId,
  curriculumIndicatorId: optionalId,
  topic: text(3, 200),
  difficulty: z.number().int().min(1).max(5).default(1),
  durationMinutes: z.number().int().min(5).max(180).default(30),
  notes: text(0, 1000).optional(),
});

export type GenerationRequest = z.infer<typeof generationRequestSchema>;

/**
 * Bulk lesson generation request: one AI lesson draft per selected subject.
 * The service turns each subject into a generation job (lesson, default topic
 * from the subject name) and processes it through the normal AI pipeline.
 */
export const bulkGenerateLessonsSchema = z.object({
  subjectIds: z.array(z.string().trim().min(1).max(36)).min(1).max(20).optional(),
  all: z.boolean().optional(),
});
export type BulkGenerateLessonsInput = z.infer<typeof bulkGenerateLessonsSchema>;

export const promptCreateSchema = z.object({
  name: text(2, 120),
  generatorKey: text(2, 60).optional(),
  category: text(2, 40).default("general"),
  systemPrompt: text(10, 8000),
  userPromptTemplate: text(10, 8000),
  description: text(0, 2000).optional(),
  activate: z.boolean().default(true),
});

export const promptVersionSchema = z.object({
  name: text(2, 120).optional(),
  systemPrompt: text(10, 8000),
  userPromptTemplate: text(10, 8000),
  description: text(0, 2000).optional(),
  activate: z.boolean().default(true),
});

export const generatedContentEditSchema = z.object({
  content: z.record(z.string(), z.unknown()),
  note: text(0, 1000).optional(),
});

export const regenerateSectionSchema = z.object({
  section: z.enum([
    "title",
    "introduction",
    "objectives",
    "explanations",
    "examples",
    "activities",
    "summary",
    "revisionQuestions",
    "quizQuestions",
    "worksheets",
    "revisionNotes",
    "flashcards",
    "vocabulary",
    "additionalExamples",
  ]),
  note: text(0, 1000).optional(),
});

export type RegenerateSection = z.infer<typeof regenerateSectionSchema>["section"];
