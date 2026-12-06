"use client";

import { useEffect, useState } from "react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

type EducationLevel = { id: string; code: string; name: string; displayOrder: number };
type LevelProfile = {
  displayName: string | null;
  description: string | null;
  displayOrder: number | null;
  iconName: string | null;
  color: string | null;
};
type SubjectRow = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  configured: boolean;
  availableLevelIds: string[];
  lessonCount: number;
  quizCount: number;
  profiles: Record<string, LevelProfile>;
};
type SubjectLevelData = { levels: EducationLevel[]; subjects: SubjectRow[] };

export function SubjectEducationLevelPanel() {
  const { patch } = useAuthFetch();
  const [data, setData] = useState<SubjectLevelData | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [nameDrafts, setNameDrafts] = useState<Record<string, Record<string, string>>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/developer/subjects/education-levels", { cache: "no-store" });
        const result = (await response.json()) as SubjectLevelData & {
          ok: boolean;
          error?: { message?: string };
        };
        if (!response.ok || !result.ok) {
          throw new Error(result.error?.message ?? "Subject level settings could not be loaded.");
        }
        if (!active) return;
        const subjects = result.subjects.map((subject) => ({
          ...subject,
          profiles: subject.profiles ?? {},
        }));
        setData({ levels: result.levels, subjects });
        setDrafts(Object.fromEntries(
          subjects.map((subject) => [
            subject.id,
            subject.configured ? subject.availableLevelIds : result.levels.map((level) => level.id),
          ]),
        ));
        setNameDrafts(Object.fromEntries(
          subjects.map((subject) => [
            subject.id,
            Object.fromEntries(
              result.levels.map((level) => [
                level.id,
                subject.profiles[level.id]?.displayName ?? "",
              ]),
            ),
          ]),
        ));
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Subject level settings could not be loaded.");
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function toggleLevel(subjectId: string, levelId: string, checked: boolean) {
    setSavedId(null);
    setDrafts((current) => {
      const selected = new Set(current[subjectId] ?? []);
      if (checked) selected.add(levelId);
      else selected.delete(levelId);
      return { ...current, [subjectId]: [...selected] };
    });
  }

  function setName(subjectId: string, levelId: string, value: string) {
    setSavedId(null);
    setNameDrafts((current) => ({
      ...current,
      [subjectId]: { ...(current[subjectId] ?? {}), [levelId]: value },
    }));
  }

  async function save(subjectId: string) {
    setSavingId(subjectId);
    setError(null);
    setSavedId(null);
    const selectedLevelIds = drafts[subjectId] ?? [];
    const profiles = Object.fromEntries(
      selectedLevelIds.map((levelId) => [
        levelId,
        { displayName: (nameDrafts[subjectId]?.[levelId] ?? "").trim() || null },
      ]),
    );
    try {
      const result = await patch("/api/developer/subjects/education-levels", {
        subjectId,
        educationLevelIds: selectedLevelIds,
        profiles,
      });
      if (!result.ok) throw new Error(result.error?.message ?? "Subject level settings could not be saved.");
      setData((current) => current && ({
        ...current,
        subjects: current.subjects.map((subject) =>
          subject.id === subjectId
            ? {
                ...subject,
                configured: true,
                availableLevelIds: selectedLevelIds,
                profiles: Object.fromEntries(
                  current.levels.map((level) => [
                    level.id,
                    {
                      ...(subject.profiles[level.id] ?? {
                        description: null,
                        displayOrder: null,
                        iconName: null,
                        color: null,
                      }),
                      displayName: (nameDrafts[subjectId]?.[level.id] ?? "").trim() || null,
                    },
                  ]),
                ),
              }
            : subject,
        ),
      }));
      setSavedId(subjectId);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Subject level settings could not be saved.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Subject availability by school level</h2>
        <p className="mt-1 text-sm text-foreground/55">
          Choose which levels can see each subject and give it a level-appropriate learning-area name.
          Leave a name blank to use the subject&apos;s default name. Learners without an assigned class use
          the level that matches their age. Subjects with no published lessons or quizzes are hidden here.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {!data && !error && <p className="text-sm text-foreground/50">Loading subject and level settings…</p>}
      {data && (
        <div className="space-y-3">
          {data.subjects.map((subject) => (
            <div key={subject.id} className="grid gap-4 rounded-xl border border-foreground/10 p-4 lg:grid-cols-[minmax(12rem,1fr)_2fr_auto] lg:items-center">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{subject.name}</p>
                <p className="text-xs text-foreground/40">
                  {subject.code} · {subject.lessonCount} lessons · {subject.quizCount} quizzes
                </p>
                {!subject.configured && (
                  <p className="mt-1 text-xs text-amber-200/75">Currently uses age-based availability</p>
                )}
              </div>
              <fieldset className="flex flex-wrap gap-x-4 gap-y-3">
                <legend className="sr-only">{subject.name} available levels</legend>
                {data.levels.map((level) => {
                  const checked = (drafts[subject.id] ?? []).includes(level.id);
                  return (
                    <div key={level.id} className="min-w-0">
                      <label className="inline-flex min-h-9 items-center gap-2 text-sm text-foreground/75">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => toggleLevel(subject.id, level.id, event.target.checked)}
                          className="size-4 accent-emerald-400"
                        />
                        {level.name}
                      </label>
                      {checked && (
                        <input
                          type="text"
                          aria-label={`${subject.name} name for ${level.name}`}
                          value={nameDrafts[subject.id]?.[level.id] ?? ""}
                          onChange={(event) => setName(subject.id, level.id, event.target.value)}
                          maxLength={120}
                          placeholder={subject.name}
                          className="mt-1 w-full min-w-40 rounded-lg border border-foreground/15 bg-black/25 px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-emerald-400/50"
                        />
                      )}
                    </div>
                  );
                })}
              </fieldset>
              <button
                type="button"
                onClick={() => void save(subject.id)}
                disabled={savingId === subject.id}
                className="min-h-10 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-slate-950 disabled:opacity-50"
              >
                {savingId === subject.id ? "Saving…" : savedId === subject.id ? "Saved" : "Save levels"}
              </button>
            </div>
          ))}
          {data.subjects.length === 0 && <p className="text-sm text-foreground/50">No subjects are available to configure.</p>}
        </div>
      )}
    </section>
  );
}
