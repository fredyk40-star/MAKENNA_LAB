"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import {
  getJson,
  loadOptions,
  optionLabel,
} from "@/components/developer/ai-studio/api";
import type { ApiError, OptionRecord } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Objective = {
  description: string;
  curriculumIndicatorId: string;
  learningObjectiveId: string;
};

type Mapping = {
  curriculumSubjectId: string;
  strandId: string;
  subStrandId: string;
  contentStandardId: string;
  curriculumIndicatorId: string;
  learningObjectiveId: string;
  sourceReference: string;
};

type TaxonomyOption = OptionRecord & { label: string };
type LessonCurriculumData = {
  lesson: { id: string; title: string; subjectId: string };
  objectives: Objective[];
  mappings: Mapping[];
};

const emptyObjective = (): Objective => ({
  description: "",
  curriculumIndicatorId: "",
  learningObjectiveId: "",
});

const emptyMapping = (): Mapping => ({
  curriculumSubjectId: "",
  strandId: "",
  subStrandId: "",
  contentStandardId: "",
  curriculumIndicatorId: "",
  learningObjectiveId: "",
  sourceReference: "",
});

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50 disabled:opacity-50";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-foreground/45";

function optionsWithLabels(items: OptionRecord[]): TaxonomyOption[] {
  return items.map((item) => {
    const label = optionLabel(item);
    return { ...item, label: item.code?.trim() ? `${item.code.trim()} · ${label}` : label };
  });
}

function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: TaxonomyOption[];
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="block">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <AdaptiveSelect
        id={id}
        label={label}
        value={value}
        onChange={onChange}
        options={options.map((option) => ({ id: option.id, label: option.label }))}
        placeholder={`Select ${label.toLowerCase()}…`}
        className={inputClass}
        disabled={disabled}
      />
    </div>
  );
}

export function LessonCurriculumEditor({ lessonId }: { lessonId: string }) {
  const { patch, ready, csrfError } = useAuthFetch();
  const [lesson, setLesson] = useState<LessonCurriculumData["lesson"] | null>(null);
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [options, setOptions] = useState<{
    curriculumSubjects: TaxonomyOption[];
    strands: TaxonomyOption[];
    subStrands: TaxonomyOption[];
    contentStandards: TaxonomyOption[];
    indicators: TaxonomyOption[];
    learningObjectives: TaxonomyOption[];
  }>({
    curriculumSubjects: [],
    strands: [],
    subStrands: [],
    contentStandards: [],
    indicators: [],
    learningObjectives: [],
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [
          curriculumData,
          curriculumSubjects,
          subjects,
          curricula,
          strands,
          subStrands,
          contentStandards,
          indicators,
          learningObjectives,
        ] = await Promise.all([
          getJson<{
            lesson: LessonCurriculumData["lesson"];
            objectives: Objective[];
            mappings: Mapping[];
            ok?: boolean;
            error?: ApiError;
          }>(
            `/api/developer/lessons/${encodeURIComponent(lessonId)}/curriculum`,
          ),
          loadOptions("/api/developer/curriculumSubjects"),
          loadOptions("/api/developer/subjects"),
          loadOptions("/api/developer/curriculum"),
          loadOptions("/api/developer/strands"),
          loadOptions("/api/developer/subStrands"),
          loadOptions("/api/developer/contentStandards"),
          loadOptions("/api/developer/curriculumIndicators"),
          loadOptions("/api/developer/learningObjectives"),
        ]);
        if (!active) return;

        const subjectsById = new Map(subjects.map((subject) => [subject.id, subject]));
        const curriculaById = new Map(curricula.map((curriculum) => [curriculum.id, curriculum]));
        const curriculumSubjectOptions = curriculumSubjects.map((row) => {
          const subject = subjectsById.get(row.subjectId ?? "");
          const curriculum = curriculaById.get(row.curriculumId ?? "");
          const subjectName = subject ? optionLabel(subject) : row.subjectId ?? row.id;
          const curriculumName = curriculum ? optionLabel(curriculum) : "";
          return {
            ...row,
            label: curriculumName ? `${subjectName} · ${curriculumName}` : subjectName,
          };
        });

        setLesson(curriculumData.lesson);
        setObjectives(curriculumData.objectives);
        setMappings(curriculumData.mappings);
        setOptions({
          curriculumSubjects: curriculumSubjectOptions,
          strands: optionsWithLabels(strands),
          subStrands: optionsWithLabels(subStrands),
          contentStandards: optionsWithLabels(contentStandards),
          indicators: optionsWithLabels(indicators),
          learningObjectives: optionsWithLabels(learningObjectives),
        });
        setError(null);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load lesson curriculum.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [lessonId]);

  function updateObjective(index: number, patch: Partial<Objective>) {
    setObjectives((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  }

  function updateMapping(index: number, patch: Partial<Mapping>) {
    setMappings((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  }

  async function save() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    const result = await patch(`/api/developer/lessons/${encodeURIComponent(lessonId)}/curriculum`, {
      objectives: objectives
        .filter((row) => row.description.trim())
        .map((row) => ({
          description: row.description.trim(),
          curriculumIndicatorId: row.curriculumIndicatorId || undefined,
          learningObjectiveId: row.learningObjectiveId || undefined,
        })),
      mappings: mappings
        .filter((row) => row.curriculumSubjectId)
        .map((row) => ({
          curriculumSubjectId: row.curriculumSubjectId,
          strandId: row.strandId || undefined,
          subStrandId: row.subStrandId || undefined,
          contentStandardId: row.contentStandardId || undefined,
          curriculumIndicatorId: row.curriculumIndicatorId || undefined,
          learningObjectiveId: row.learningObjectiveId || undefined,
          sourceReference: row.sourceReference.trim() || undefined,
        })),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error?.message ?? "Unable to save lesson curriculum.");
      return;
    }
    setSuccess("Lesson objectives and curriculum mappings saved.");
  }

  if (loading) {
    return <p className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5 text-sm text-foreground/55">Loading lesson taxonomy…</p>;
  }

  return (
    <div className="space-y-5">
      <DeveloperCsrfNotice csrfError={csrfError} />
      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      {lesson && (
        <p className="text-sm text-foreground/60">
          Editing taxonomy for <span className="font-semibold text-foreground">{lesson.title}</span>.
          Internal lessons can remain unmapped.
        </p>
      )}
      <p className="text-xs text-foreground/45">
        Need to add taxonomy records first?{" "}
        <Link href="/developer/curriculum/taxonomy" className="font-semibold text-emerald-200 underline">
          Open Curriculum taxonomy
        </Link>
        .
      </p>

      <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Lesson objectives</h2>
            <p className="text-xs text-foreground/45">Each objective can be linked to a curriculum indicator and learning objective.</p>
          </div>
          <button type="button" onClick={() => setObjectives((rows) => [...rows, emptyObjective()])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
            <Plus className="size-3.5" aria-hidden /> Add
          </button>
        </div>
        {objectives.length === 0 && <p className="text-sm text-foreground/45">No learning objectives linked.</p>}
        {objectives.map((objective, index) => (
          <div key={index} className="space-y-3 rounded-xl border border-foreground/10 bg-card p-4">
            <label className="block">
              <span className={labelClass}>Objective description</span>
              <textarea value={objective.description} onChange={(event) => updateObjective(index, { description: event.target.value })} rows={2} className={inputClass} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Curriculum indicator"
                value={objective.curriculumIndicatorId ?? ""}
                onChange={(curriculumIndicatorId) => updateObjective(index, { curriculumIndicatorId, learningObjectiveId: "" })}
                options={options.indicators}
              />
              <SelectField
                label="Learning objective"
                value={objective.learningObjectiveId ?? ""}
                onChange={(learningObjectiveId) => updateObjective(index, { learningObjectiveId })}
                options={options.learningObjectives.filter((option) => option.curriculumIndicatorId === objective.curriculumIndicatorId)}
                disabled={!objective.curriculumIndicatorId}
              />
            </div>
            <button type="button" onClick={() => setObjectives((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-300">
              <Trash2 className="size-3.5" aria-hidden /> Remove
            </button>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Curriculum mappings</h2>
            <p className="text-xs text-foreground/45">Select a curriculum subject, then choose any applicable linked levels.</p>
          </div>
          <button type="button" onClick={() => setMappings((rows) => [...rows, emptyMapping()])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
            <Plus className="size-3.5" aria-hidden /> Add
          </button>
        </div>
        {mappings.length === 0 && <p className="text-sm text-foreground/45">No curriculum mappings linked.</p>}
        {mappings.map((mapping, index) => (
          <div key={index} className="grid gap-3 rounded-xl border border-foreground/10 bg-card p-4 sm:grid-cols-2">
            <SelectField
              label="Curriculum subject"
              value={mapping.curriculumSubjectId}
              onChange={(curriculumSubjectId) => updateMapping(index, {
                curriculumSubjectId,
                strandId: "",
                subStrandId: "",
                contentStandardId: "",
                curriculumIndicatorId: "",
                learningObjectiveId: "",
              })}
              options={options.curriculumSubjects}
            />
            <SelectField
              label="Strand"
              value={mapping.strandId ?? ""}
              onChange={(strandId) => updateMapping(index, { strandId, subStrandId: "", contentStandardId: "", curriculumIndicatorId: "", learningObjectiveId: "" })}
              options={options.strands.filter((option) => option.curriculumSubjectId === mapping.curriculumSubjectId)}
              disabled={!mapping.curriculumSubjectId}
            />
            <SelectField
              label="Sub-strand"
              value={mapping.subStrandId ?? ""}
              onChange={(subStrandId) => updateMapping(index, { subStrandId, contentStandardId: "", curriculumIndicatorId: "", learningObjectiveId: "" })}
              options={options.subStrands.filter((option) => option.strandId === mapping.strandId)}
              disabled={!mapping.strandId}
            />
            <SelectField
              label="Content standard"
              value={mapping.contentStandardId ?? ""}
              onChange={(contentStandardId) => updateMapping(index, { contentStandardId, curriculumIndicatorId: "", learningObjectiveId: "" })}
              options={options.contentStandards.filter((option) => option.subStrandId === mapping.subStrandId)}
              disabled={!mapping.subStrandId}
            />
            <SelectField
              label="Curriculum indicator"
              value={mapping.curriculumIndicatorId ?? ""}
              onChange={(curriculumIndicatorId) => updateMapping(index, { curriculumIndicatorId, learningObjectiveId: "" })}
              options={options.indicators.filter((option) => option.contentStandardId === mapping.contentStandardId)}
              disabled={!mapping.contentStandardId}
            />
            <SelectField
              label="Learning objective"
              value={mapping.learningObjectiveId ?? ""}
              onChange={(learningObjectiveId) => updateMapping(index, { learningObjectiveId })}
              options={options.learningObjectives.filter((option) => option.curriculumIndicatorId === mapping.curriculumIndicatorId)}
              disabled={!mapping.curriculumIndicatorId}
            />
            <label className="block sm:col-span-2">
              <span className={labelClass}>Source reference</span>
              <input value={mapping.sourceReference ?? ""} onChange={(event) => updateMapping(index, { sourceReference: event.target.value })} className={inputClass} />
            </label>
            <button type="button" onClick={() => setMappings((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-300 sm:col-span-2">
              <Trash2 className="size-3.5" aria-hidden /> Remove
            </button>
          </div>
        ))}
      </section>

      <div className="flex justify-end">
        <button type="button" onClick={() => void save()} disabled={!ready || busy} className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40">
          {busy ? "Saving…" : "Save taxonomy"}
        </button>
      </div>
    </div>
  );
}
