"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { getJson } from "@/components/developer/ai-studio/api";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Section = { id: string; position: number; title: string };

type LessonItem = {
  id: string;
  subjectId: string;
  code: string;
  title: string;
  description: string | null;
  difficulty: number;
  estimatedMinutes: number;
  isPublished: boolean;
  sortOrder: number;
  minAge: number;
  maxAge: number;
  xpReward: number;
  status: string;
  translations: Record<string, TranslationCopy> | null;
};

type TranslationCopy = {
  title?: string;
  description?: string | null;
  sections?: Record<string, { title?: string; content?: string | null }>;
};

const LANGUAGES = [
  { code: "twi", label: "Twi" },
  { code: "ga", label: "Ga" },
  { code: "ewe", label: "Ewe" },
  { code: "ha", label: "Hausa" },
] as const;

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";

export function LessonTranslationsEditor({
  lessonId,
  sections,
  sourceTitle,
  sourceDescription,
}: {
  lessonId: string;
  sections: Section[];
  sourceTitle: string;
  sourceDescription?: string | null;
}) {
  const { patch, ready, csrfError } = useAuthFetch();
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]["code"]>("twi");
  const [translations, setTranslations] = useState<Record<string, TranslationCopy>>({});
  const [lesson, setLesson] = useState<LessonItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!lessonId) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const data = await getJson<{ ok?: boolean; item: LessonItem }>(`/api/developer/lessons/${encodeURIComponent(lessonId)}`);
      setLesson(data.item);
      const rawTranslations = data.item.translations as unknown;
      let parsedTranslations: Record<string, TranslationCopy> = {};
      if (rawTranslations && typeof rawTranslations === "object" && !Array.isArray(rawTranslations)) {
        parsedTranslations = rawTranslations as Record<string, TranslationCopy>;
      } else if (typeof rawTranslations === "string") {
        try {
          const parsed: unknown = JSON.parse(rawTranslations);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            parsedTranslations = parsed as Record<string, TranslationCopy>;
          }
        } catch {
          parsedTranslations = {};
        }
      }
      setTranslations(parsedTranslations);
    } catch (caught) {
      setLesson(null);
      setError(caught instanceof Error ? caught.message : "Translations could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const current = translations[language] ?? {};
  const translatedLanguages = useMemo(
    () => LANGUAGES.filter((item) => translations[item.code]).map((item) => item.label),
    [translations],
  );

  function updateCurrent(patchValue: Partial<TranslationCopy>) {
    setTranslations((existing) => ({
      ...existing,
      [language]: { ...(existing[language] ?? {}), ...patchValue },
    }));
    setNotice(null);
  }

  function updateSection(sectionId: string, patchValue: { title?: string; content?: string }) {
    setTranslations((existing) => {
      const copy = existing[language] ?? {};
      return {
        ...existing,
        [language]: {
          ...copy,
          sections: {
            ...(copy.sections ?? {}),
            [sectionId]: { ...(copy.sections?.[sectionId] ?? {}), ...patchValue },
          },
        },
      };
    });
    setNotice(null);
  }

  function removeLanguage() {
    setTranslations((existing) => {
      const next = { ...existing };
      delete next[language];
      return next;
    });
    setNotice(null);
  }

  async function save() {
    if (!lesson || !ready || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    const cleaned: Record<string, TranslationCopy> = {};
    for (const [code, copy] of Object.entries(translations)) {
      const sectionsCopy = Object.fromEntries(
        Object.entries(copy.sections ?? {}).filter(([, value]) => value.title?.trim() || value.content?.trim()),
      );
      if (!copy.title?.trim() && !copy.description?.trim() && Object.keys(sectionsCopy).length === 0) continue;
      cleaned[code] = {
        ...(copy.title?.trim() ? { title: copy.title.trim() } : {}),
        ...(copy.description?.trim() ? { description: copy.description.trim() } : {}),
        ...(Object.keys(sectionsCopy).length ? { sections: sectionsCopy } : {}),
      };
    }

    const response = await patch(`/api/developer/lessons/${encodeURIComponent(lessonId)}`, {
      subjectId: lesson.subjectId,
      code: lesson.code,
      title: lesson.title,
      description: lesson.description ?? undefined,
      difficulty: lesson.difficulty,
      estimatedMinutes: lesson.estimatedMinutes,
      isPublished: lesson.isPublished,
      sortOrder: lesson.sortOrder,
      minAge: lesson.minAge,
      maxAge: lesson.maxAge,
      xpReward: lesson.xpReward,
      status: lesson.status,
      translations: JSON.stringify(cleaned),
    });
    setSaving(false);
    if (!response.ok) {
      setError(response.error?.message ?? "Translations could not be saved.");
      return;
    }
    setTranslations(cleaned);
    setNotice(
      Object.keys(cleaned).length
        ? `Saved translations for ${Object.keys(cleaned).length} language${Object.keys(cleaned).length === 1 ? "" : "s"}.`
        : "Cleared all translations; learners will see the English source.",
    );
  }

  return (
    <section className="rounded-3xl border border-sky-400/20 bg-sky-400/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Translations</h2>
          <p className="mt-1 text-sm text-foreground/55">
            Add per-language titles, descriptions and section copy. Missing fields fall back to English, so partial
            translations are safe to publish.
          </p>
        </div>
        <span className="rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/60">
          {translatedLanguages.length ? translatedLanguages.join(", ") : "English only"}
        </span>
      </div>

      {error && <div className="mt-4"><Alert tone="error">{error}</Alert></div>}
      {notice && <div className="mt-4"><Alert tone="success">{notice}</Alert></div>}
      {csrfError && <p className="mt-3 text-xs text-amber-600">{csrfError}</p>}

      {loading ? (
        <p className="mt-4 text-sm text-foreground/50">Loading translations…</p>
      ) : !lesson ? (
        <p className="mt-4 text-sm text-foreground/50">Select a lesson to edit its translations.</p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLanguage(item.code)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  language === item.code
                    ? "border-sky-400/50 bg-sky-400/15 text-sky-600"
                    : "border-foreground/15 bg-foreground/5 text-foreground/60 hover:text-foreground/85"
                }`}
              >
                {item.label}
                {translations[item.code] ? " ✓" : ""}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className={labelClass}>Title ({language})</span>
              <input
                value={current.title ?? ""}
                onChange={(event) => updateCurrent({ title: event.target.value })}
                maxLength={200}
                placeholder={sourceTitle}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className={labelClass}>Description ({language})</span>
              <textarea
                value={current.description ?? ""}
                onChange={(event) => updateCurrent({ description: event.target.value })}
                rows={2}
                maxLength={4000}
                placeholder={sourceDescription ?? "Optional description"}
                className={inputClass}
              />
            </label>
          </div>

          {sections.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground/80">Section copy</h3>
              {sections.map((section) => (
                <div key={section.id} className="grid gap-3 rounded-xl border border-foreground/10 bg-card/60 p-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className={labelClass}>Section {section.position} title</span>
                    <input
                      value={current.sections?.[section.id]?.title ?? ""}
                      onChange={(event) => updateSection(section.id, { title: event.target.value })}
                      maxLength={200}
                      placeholder={section.title}
                      className={inputClass}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={labelClass}>Section {section.position} content</span>
                    <textarea
                      value={current.sections?.[section.id]?.content ?? ""}
                      onChange={(event) => updateSection(section.id, { content: event.target.value })}
                      rows={2}
                      maxLength={20_000}
                      placeholder="Leave blank to use the English content."
                      className={inputClass}
                    />
                  </label>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void save()}
              disabled={!ready || saving}
              className="rounded-xl bg-linear-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
            >
              {saving ? "Saving…" : "Save translations"}
            </button>
            {translations[language] && (
              <button
                type="button"
                onClick={removeLanguage}
                className="rounded-xl border border-rose-400/30 px-4 py-2.5 text-sm text-rose-600"
              >
                Remove {LANGUAGES.find((item) => item.code === language)?.label} copy
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
