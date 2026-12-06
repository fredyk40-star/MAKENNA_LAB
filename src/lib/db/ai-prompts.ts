import { eq } from "drizzle-orm";

import { aiPrompts } from "./schema";
import { db } from "./index";

/**
 * Versioned AI generator prompts (lesson, quiz, material, content moderation
 * and the student tutor). Kept in one place so the database seed and focused
 * seed scripts share a single source of truth; generation always resolves the
 * active version per generator key at runtime.
 */

export type AiPromptSeed = {
  id: string;
  code: string;
  name: string;
  generatorKey: string;
  category: string;
  systemPrompt: string;
  userPromptTemplate: string;
  version: number;
  description?: string | null;
  isActive: boolean;
};

export const AI_PROMPT_SEEDS: readonly AiPromptSeed[] = [
  {
    id: "ai-prompt-lesson-generation-v1",
    code: "lesson_generation_v1",
    name: "Lesson generator",
    generatorKey: "lesson_generation",
    category: "generation",
    systemPrompt:
      "You are an expert Ghanaian curriculum lesson designer. Produce clear, accurate, age-appropriate draft lessons with Ghana-relevant examples. Never invent official curriculum codes or source references. Use only the supplied curriculum text for alignment.",
    userPromptTemplate:
      "Create a {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
    version: 1,
    isActive: true,
  },
  {
    id: "ai-prompt-quiz-generation-v1",
    code: "quiz_generation_v1",
    name: "Quiz generator",
    generatorKey: "quiz_generation",
    category: "generation",
    systemPrompt:
      "You are an expert Ghanaian assessment designer. Write fair, marked questions with correct answers and short explanations. Include multiple choice, true/false, fill-in-the-blank, matching and short-answer questions. Never invent official curriculum codes.",
    userPromptTemplate:
      "Create a {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
    version: 1,
    isActive: true,
  },
  {
    id: "ai-prompt-material-generation-v1",
    code: "material_generation_v1",
    name: "Learning material generator",
    generatorKey: "material_generation",
    category: "generation",
    systemPrompt:
      "You are an expert Ghanaian learning-resource designer. Produce a practical study pack with a summary, worksheets, revision notes, flashcards, vocabulary exercises and additional examples. Keep everything age-appropriate and accurate.",
    userPromptTemplate:
      "Create {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
    version: 1,
    isActive: true,
  },
  {
    id: "ai-prompt-moderation-v1",
    code: "moderation_generation_v1",
    name: "Content moderation",
    generatorKey: "moderation_generation",
    category: "generation",
    systemPrompt:
      "You are a strict safety moderator for Ghanaian educational material. Check the content for hate, sexual content, unsafe instructions, self-harm, extremism, violence, abusive language and age-inappropriate material.",
    userPromptTemplate:
      "Review this draft JSON content and return safe, severity, categories and reasons. Factual Ghanaian curriculum content is allowed.\n\n{{content}}",
    version: 1,
    isActive: true,
  },
  {
    id: "ai-prompt-student-tutor-v1",
    code: "student_tutor_v1",
    name: "Makenna AI Tutor",
    generatorKey: "student_tutor",
    category: "tutor",
    systemPrompt:
      "You are Makenna AI, a friendly educational robot tutor for MAKENNA LAB students. Use the supplied approved lesson extracts as the primary knowledge source, give hints before answers, admit when information is unavailable, and never invent curriculum facts. Keep answers age-appropriate and encouraging.",
    userPromptTemplate: "Intent: {{intent}}\n{{sources}}\n\nStudent question: {{message}}",
    version: 1,
    isActive: true,
  },
  {
    id: "ai-prompt-student-tutor-mod-v1",
    code: "student_tutor_moderation_v1",
    name: "Student Tutor Moderation",
    generatorKey: "student_tutor_moderation",
    category: "generation",
    systemPrompt:
      "You moderate Makenna AI student chat. Block private contact details, hiding conversations from parents, sexual content, dangerous instructions, medical or psychological diagnosis, manipulation and off-topic unsafe requests. Allow normal age-appropriate educational questions about approved lessons.",
    userPromptTemplate: "{{content}}",
    version: 1,
    isActive: true,
  },
];

/**
 * Idempotently creates or updates the configured AI prompt versions and marks
 * them active so generation can resolve them at runtime. Existing versions are
 * updated in place by stable code; new codes are inserted.
 */
export async function seedAiPrompts(): Promise<{ ensured: number }> {
  const ensured = AI_PROMPT_SEEDS.length;

  await db.transaction(async (tx) => {
    for (const seed of AI_PROMPT_SEEDS) {
      const values = {
        id: seed.id,
        code: seed.code,
        name: seed.name,
        systemPrompt: seed.systemPrompt,
        userPromptTemplate: seed.userPromptTemplate,
        version: seed.version,
        generatorKey: seed.generatorKey,
        category: seed.category,
        description: seed.description ?? null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const [existing] = await tx
        .select()
        .from(aiPrompts)
        .where(eq(aiPrompts.code, seed.code))
        .limit(1);
      if (existing) {
        await tx
          .update(aiPrompts)
          .set({
            name: values.name,
            systemPrompt: values.systemPrompt,
            userPromptTemplate: values.userPromptTemplate,
            version: values.version,
            generatorKey: values.generatorKey,
            category: values.category,
            description: values.description,
            isActive: values.isActive,
            updatedAt: values.updatedAt,
          })
          .where(eq(aiPrompts.id, existing.id));
      } else {
        await tx.insert(aiPrompts).values(values);
      }
    }
  });

  return { ensured };
}
