"use client";

import { useEffect, useState } from "react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

type EducationLevel = { id: string; code: string; name: string; displayOrder: number };
type SubjectRow = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  configured: boolean;
  availableLevelIds: string[];
};
type SubjectLevelData = { levels: EducationLevel[]; subjects: SubjectRow[] };

export function SubjectEducationLevelPanel() {
  const { patch } = useAuthFetch();
  const [data, setData] = useState<SubjectLevelData | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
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
        setData({ levels: result.levels, subjects: result.subjects });
        setDrafts(Object.fromEntries(
          result.subjects.map((subject) => [
            subject.id,
            subject.configured ? subject.availableLevelIds : result.levels.map((level) => level.id),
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

  async function save(subjectId: string) {
    setSavingId(subjectId);
    setError(null);
    setSavedId(null);
    try {
      const result = await patch("/api/developer/subjects/education-levels", {
        subjectId,
        educationLevelIds: drafts[subjectId] ?? [],
      });
      if (!result.ok) throw new Error(result.error?.message ?? "Subject level settings could not be saved.");
      setData((current) => current && ({
        ...current,
        subjects: current.subjects.map((subject) =>
          subject.id === subjectId
            ? { ...subject, configured: true, availableLevelIds: drafts[subjectId] ?? [] }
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
          Choose which levels can see each subject. Students without an assigned class continue to see subjects by age.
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
                <p className="text-xs text-foreground/40">{subject.code}</p>
                {!subject.configured && (
                  <p className="mt-1 text-xs text-amber-200/75">Currently uses age-based availability</p>
                )}
              </div>
              <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
                <legend className="sr-only">{subject.name} available levels</legend>
                {data.levels.map((level) => (
                  <label key={level.id} className="inline-flex min-h-9 items-center gap-2 text-sm text-foreground/75">
                    <input
                      type="checkbox"
                      checked={(drafts[subject.id] ?? []).includes(level.id)}
                      onChange={(event) => toggleLevel(subject.id, level.id, event.target.checked)}
                      className="size-4 accent-emerald-400"
                    />
                    {level.name}
                  </label>
                ))}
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
