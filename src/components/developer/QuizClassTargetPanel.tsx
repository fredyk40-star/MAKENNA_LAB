"use client";

import { useEffect, useMemo, useState } from "react";

import { SearchableMultiSelect, SearchableSelect } from "@/components/developer/SearchableSelect";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type QuizOption = OptionRecord & { title?: string | null };

export function QuizClassTargetPanel() {
  const { patch } = useAuthFetch();
  const [quizzes, setQuizzes] = useState<QuizOption[]>([]);
  const [classes, setClasses] = useState<OptionRecord[]>([]);
  const [levels, setLevels] = useState<OptionRecord[]>([]);
  const [quizId, setQuizId] = useState("");
  const [classIds, setClassIds] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const [quizRows, classRows, levelRows] = await Promise.all([
          loadDeveloperOptions("/api/developer/quizzes"),
          loadDeveloperOptions("/api/developer/classes"),
          loadDeveloperOptions("/api/developer/educationLevels"),
        ]);
        if (!active) return;
        setQuizzes(quizRows as QuizOption[]);
        setClasses(classRows);
        setLevels(levelRows);
        if (quizRows.length === 0) setError("Create a quiz before configuring class availability.");
      } catch {
        if (active) setError("Quiz class options could not be loaded. Refresh and try again.");
      } finally {
        if (active) setLoadingOptions(false);
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!quizId) return;
    let active = true;
    async function loadTargets() {
      setError(null);
      setSaved(false);
      try {
        const response = await fetch(`/api/developer/quizzes/${encodeURIComponent(quizId)}/classes`, {
          cache: "no-store",
        });
        const result = (await response.json()) as {
          ok: boolean;
          result?: { classIds: string[] };
          error?: { message?: string };
        };
        if (!response.ok || !result.ok || !result.result) {
          throw new Error(result.error?.message ?? "Quiz class targets could not be loaded.");
        }
        if (active) setClassIds(result.result.classIds);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Quiz class targets could not be loaded.");
      } finally {
        if (active) setLoadingTargets(false);
      }
    }
    void loadTargets();
    return () => {
      active = false;
    };
  }, [quizId]);

  const quizOptions = useMemo(
    () => quizzes.map((quiz) => ({
      id: quiz.id,
      label: `${quiz.title?.trim() || optionLabel(quiz)}${quiz.code ? ` · ${quiz.code}` : ""}`,
    })),
    [quizzes],
  );
  const levelNames = useMemo(() => new Map(levels.map((level) => [level.id, optionLabel(level)])), [levels]);
  const classOptions = useMemo(
    () => classes.map((schoolClass) => ({
      id: schoolClass.id,
      label: `${optionLabel(schoolClass)}${schoolClass.educationLevelId ? ` · ${levelNames.get(schoolClass.educationLevelId) ?? "School level"}` : ""}`,
    })),
    [classes, levelNames],
  );

  async function save() {
    if (!quizId) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await patch(`/api/developer/quizzes/${encodeURIComponent(quizId)}/classes`, { classIds });
      if (!result.ok) throw new Error(result.error?.message ?? "Quiz class targets could not be saved.");
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Quiz class targets could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-foreground/10 bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Quiz availability by class</h2>
        <p className="mt-1 text-sm text-foreground/55">
          Target a quiz to exact classes. Students must match both a selected class and the quiz age range. No class selection keeps age-based access.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {loadingOptions ? (
        <p className="text-sm text-foreground/50">Loading quizzes and classes…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(14rem,1fr)_2fr_auto] lg:items-end">
          <SearchableSelect
            id="quiz-class-target-quiz"
            label="Quiz"
            value={quizId}
            options={quizOptions}
            onChange={(value) => {
              setQuizId(value);
              setClassIds([]);
              setLoadingTargets(Boolean(value));
            }}
            placeholder="Choose a quiz"
          />
          <div className="space-y-1">
            <span className="block text-xs font-semibold uppercase tracking-widest text-foreground/45">School classes</span>
            {loadingTargets ? (
              <p className="flex min-h-11 items-center text-sm text-foreground/45">Loading selected classes…</p>
            ) : (
              <SearchableMultiSelect
                id="quiz-class-target-classes"
                label="School classes"
                values={classIds}
                onChange={(selected) => {
                  setClassIds(selected);
                  setSaved(false);
                }}
                options={classOptions}
                placeholder="Select classes"
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!quizId || loadingTargets || saving}
            className="min-h-11 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving ? "Saving…" : saved ? "Saved" : "Save classes"}
          </button>
        </div>
      )}
    </section>
  );
}
