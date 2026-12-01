import type { LessonTranslations } from "@/lib/db/schema/learning";

/**
 * Supported learning languages.
 *
 * Content ships in English and may be partially translated. Every consumer
 * falls back to English field-by-field, so a missing translation never hides a
 * lesson. Speech locales are advisory: the device picks the closest installed
 * voice and browsers without that voice read the text with their default one.
 */
export const LANGUAGE_OPTIONS = [
  { code: "en", label: "English", speech: "en-GB" },
  { code: "twi", label: "Twi (Akan)", speech: "ak-GH" },
  { code: "ga", label: "Ga", speech: "gaa-GH" },
  { code: "ewe", label: "Ewe", speech: "ee-GH" },
  { code: "dag", label: "Dagbani (Dagbanli)", speech: "dag-GH" },
  { code: "ha", label: "Hausa", speech: "ha-NG" },
] as const;

export type LanguageCode = (typeof LANGUAGE_OPTIONS)[number]["code"];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && LANGUAGE_OPTIONS.some((option) => option.code === value);
}

export function languageFor(code: unknown): (typeof LANGUAGE_OPTIONS)[number] {
  return LANGUAGE_OPTIONS.find((option) => option.code === code) ?? LANGUAGE_OPTIONS[0];
}

export function languageLabel(code: unknown): string {
  return languageFor(code).label;
}

export function speechLocale(code: unknown): string {
  return languageFor(code).speech;
}

type TranslatableSection = {
  id: string;
  title: string;
  content: string | null;
};

/**
 * Applies a language's lesson copy over the English source. Sections are
 * matched by id; unknown languages and missing fields keep the original value.
 */
export function applyLessonTranslation<T extends TranslatableSection>(input: {
  language: string;
  translations: LessonTranslations | null | undefined;
  title: string;
  description: string | null;
  sections: T[];
}): { title: string; description: string | null; sections: T[] } {
  if (input.language === DEFAULT_LANGUAGE || !input.translations) {
    return { title: input.title, description: input.description, sections: input.sections };
  }

  const translation = input.translations[input.language];
  if (!translation) {
    return { title: input.title, description: input.description, sections: input.sections };
  }

  const sectionCopy = translation.sections ?? {};
  return {
    title: translation.title?.trim() || input.title,
    description: translation.description === undefined ? input.description : translation.description,
    sections: input.sections.map((section) => {
      const copy = sectionCopy[section.id];
      if (!copy) return section;
      return {
        ...section,
        title: copy.title?.trim() || section.title,
        content: copy.content === undefined ? section.content : copy.content,
      };
    }),
  };
}
