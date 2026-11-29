import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { childPreferences, lessons } from "@/lib/db/schema";
import type { LessonTranslations } from "@/lib/db/schema/learning";
import { applyLessonTranslation, DEFAULT_LANGUAGE, isLanguageCode, type LanguageCode } from "@/lib/learning/language";
import type { LessonDetailDto } from "@/lib/student/dto";

export type ChildLearningPreferences = {
  language: LanguageCode;
  leaderboardOptIn: boolean;
};

export const LANGUAGE_PREFERENCE_KEY = "language";
export const LEADERBOARD_PREFERENCE_KEY = "leaderboard_opt_in";

/** Reads language and challenge participation, defaulting safely. */
export async function getChildLearningPreferences(childId: string): Promise<ChildLearningPreferences> {
  const rows = await db
    .select({ key: childPreferences.key, value: childPreferences.value })
    .from(childPreferences)
    .where(eq(childPreferences.childId, childId));
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const language = map.get(LANGUAGE_PREFERENCE_KEY);
  return {
    language: isLanguageCode(language) ? language : DEFAULT_LANGUAGE,
    leaderboardOptIn: map.get(LEADERBOARD_PREFERENCE_KEY) === "true",
  };
}

export async function getChildLanguage(childId: string): Promise<LanguageCode> {
  return (await getChildLearningPreferences(childId)).language;
}

/**
 * Overlays stored translations on an already-authorized lesson DTO. English
 * requests skip the extra query entirely.
 */
export async function localizeLessonForChild(
  childId: string,
  lesson: LessonDetailDto,
): Promise<LessonDetailDto> {
  const language = await getChildLanguage(childId);
  if (language === DEFAULT_LANGUAGE) return lesson;

  const [row] = await db
    .select({ translations: lessons.translations })
    .from(lessons)
    .where(eq(lessons.id, lesson.id))
    .limit(1);
  const translations = (row?.translations ?? null) as LessonTranslations | null;
  const localized = applyLessonTranslation({
    language,
    translations,
    title: lesson.title,
    description: lesson.description,
    sections: lesson.sections,
  });

  return { ...lesson, ...localized };
}
