"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { SearchableMultiSelect, SearchableSelect } from "@/components/developer/SearchableSelect";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { nextCodeFromPattern } from "@/lib/developer/code-suggestions";

type Option = { id: string; name: string; label: string };
type ObjectiveRow = {
  description: string;
  curriculumIndicatorId: string;
  learningObjectiveId: string;
};
type MappingRow = {
  curriculumSubjectId: string;
  strandId: string;
  subStrandId: string;
  contentStandardId: string;
  curriculumIndicatorId: string;
  learningObjectiveId: string;
  sourceReference: string;
};
type SectionRow = {
  position: number;
  title: string;
  content: string;
  examples: string;
  resources: string;
  exercises: string;
};

const emptyObjective: ObjectiveRow = {
  description: "",
  curriculumIndicatorId: "",
  learningObjectiveId: "",
};
const emptyMapping: MappingRow = {
  curriculumSubjectId: "",
  strandId: "",
  subStrandId: "",
  contentStandardId: "",
  curriculumIndicatorId: "",
  learningObjectiveId: "",
  sourceReference: "",
};
const emptySection = (position: number): SectionRow => ({
  position,
  title: "",
  content: "",
  examples: "",
  resources: "",
  exercises: "",
});

const RESOURCE_TYPES = new Set(["image", "audio", "video", "pdf", "text"]);

type ErrorFields = Record<string, string>;

type TaxonomyOption = {
  id: string;
  name: string;
  code: string;
  label: string;
  curriculumSubjectId?: string | null;
  strandId?: string | null;
  subStrandId?: string | null;
  contentStandardId?: string | null;
  curriculumIndicatorId?: string | null;
  learningObjectiveId?: string | null;
  curriculumId?: string | null;
  subjectId?: string | null;
};

function lines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function curriculumBand(curriculum: OptionRecord | undefined): string {
  const identity = `${curriculum?.code ?? ""} ${curriculum?.name ?? ""}`.toLocaleLowerCase();
  if (/\bkg\b|kindergarten/.test(identity)) return "KG";
  if (/\bpri\b|primary/.test(identity)) return "Primary";
  if (/\bjhs\b|junior high/.test(identity)) return "JHS";
  return "Level not specified";
}

function validResourceUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Mirrors the server schema so common mistakes are shown before the POST. */
function validatePayload(payload: Record<string, unknown>): ErrorFields {
  const errors: ErrorFields = {};
  const code = String(payload.code ?? "");
  const title = String(payload.title ?? "");
  const minAge = Number(payload.minAge);
  const maxAge = Number(payload.maxAge);

  if (!/^[a-z0-9-_]+$/.test(code)) {
    errors.code = "Use only lowercase letters, numbers, hyphens and underscores.";
  } else if (code.length > 60) {
    errors.code = "Keep the code under 60 characters.";
  }
  if (!title.trim()) errors.title = "Enter a title.";
  if (title.length > 200) errors.title = "Keep the title under 200 characters.";
  if (!payload.subjectId) errors.subjectId = "Select a subject.";
  if (minAge > maxAge) errors.maxAge = "Maximum age must be greater than or equal to minimum age.";

  const sections = Array.isArray(payload.sections)
    ? (payload.sections as Array<{ position?: unknown; resources?: Array<{ url?: unknown }> }>)
    : [];
  sections.forEach((section, index) => {
    const position = section.position;
    if (typeof position !== "number" || !Number.isInteger(position) || position < 1 || position > 500) {
      errors[`sections.${index}.position`] = "Section position must be a whole number from 1 to 500.";
    }
    (section.resources ?? []).forEach((resource, resourceIndex) => {
      const url = typeof resource.url === "string" ? resource.url : "";
      if (!validResourceUrl(url)) {
        errors[`sections.${index}.resources.${resourceIndex}.url`] =
          "Use an http(s) URL or an internal path starting with a single slash.";
      }
    });
  });

  return errors;
}

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";

export function LessonBuilder() {
  const { post, ready, csrfError } = useAuthFetch();
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [code, setCode] = useState("");
  const [codeMode, setCodeMode] = useState<"pick" | "custom">("pick");
  const [recentCodes, setRecentCodes] = useState<string[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
  const [codesError, setCodesError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classIds, setClassIds] = useState<string[]>([]);
  const [minAge, setMinAge] = useState("5");
  const [maxAge, setMaxAge] = useState("15");
  const [difficulty, setDifficulty] = useState("1");
  const [estimatedMinutes, setEstimatedMinutes] = useState("15");
  const [xpReward, setXpReward] = useState("20");
  const [sortOrder, setSortOrder] = useState("0");
  const [objectives, setObjectives] = useState<ObjectiveRow[]>([{ ...emptyObjective }]);
  const [mappings, setMappings] = useState<MappingRow[]>([]);
  const [sections, setSections] = useState<SectionRow[]>([emptySection(1)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorFields, setErrorFields] = useState<ErrorFields>({});
  const [createdId, setCreatedId] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const [taxonomy, setTaxonomy] = useState<{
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
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setTaxonomyLoading(true);
      try {
        const [curriculumSubjects, strands, subStrands, contentStandards, indicators, learningObjectives, subjects, curricula] = await Promise.all([
          loadDeveloperOptions("/api/developer/curriculumSubjects"),
          loadDeveloperOptions("/api/developer/strands"),
          loadDeveloperOptions("/api/developer/subStrands"),
          loadDeveloperOptions("/api/developer/contentStandards"),
          loadDeveloperOptions("/api/developer/curriculumIndicators"),
          loadDeveloperOptions("/api/developer/learningObjectives"),
          loadDeveloperOptions("/api/developer/subjects"),
          loadDeveloperOptions("/api/developer/curriculum"),
        ]);
        const subjectRows = new Map(subjects.map((subject) => [subject.id, subject]));
        const curriculaById = new Map(curricula.map((curriculum) => [curriculum.id, curriculum]));
        const toOption = (item: OptionRecord): TaxonomyOption => ({
          id: item.id,
          name: item.name?.trim() || item.code?.trim() || item.description?.trim() || item.id,
          code: item.code?.trim() || "",
          label: item.code?.trim() ? `${item.code.trim()} · ${item.name?.trim() || item.id}` : item.name?.trim() || item.id,
          curriculumSubjectId: item.curriculumSubjectId ?? null,
          strandId: item.strandId ?? null,
          subStrandId: item.subStrandId ?? null,
          contentStandardId: item.contentStandardId ?? null,
          curriculumIndicatorId: item.curriculumIndicatorId ?? null,
        });
        const curriculumSubjectOptions = curriculumSubjects.map((row) => {
          const subject = subjectRows.get(row.subjectId ?? "");
          const name = subject ? optionLabel(subject) : row.id;
          const curriculum = row.curriculumId ? curriculaById.get(row.curriculumId) : undefined;
          const band = curriculumBand(curriculum);
          const curriculumName = curriculum ? optionLabel(curriculum) : "Curriculum not specified";
          return {
            id: row.id,
            name,
            code: subject?.code ?? "",
            label: `${name} · ${curriculumName} · ${band}`,
            curriculumId: row.curriculumId ?? null,
            subjectId: row.subjectId ?? null,
          };
        });
        if (cancelled) return;
        setTaxonomy({
          curriculumSubjects: curriculumSubjectOptions,
          strands: strands.map(toOption),
          subStrands: subStrands.map(toOption),
          contentStandards: contentStandards.map(toOption),
          indicators: indicators.map(toOption),
          learningObjectives: learningObjectives.map(toOption),
        });
        setTaxonomyError(null);
      } catch {
        if (!cancelled) setTaxonomyError("Curriculum taxonomy options could not be loaded. Refresh and try again.");
      } finally {
        if (!cancelled) setTaxonomyLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [subjects]);

  const loadOptions = useCallback(async () => {
    try {
      const [subjectRows, classRows, curriculumRows] = await Promise.all([
        loadDeveloperOptions("/api/developer/subjects"),
        loadDeveloperOptions("/api/developer/classes"),
        loadDeveloperOptions("/api/developer/curriculum"),
      ]);
      const curriculaById = new Map(curriculumRows.map((curriculum) => [curriculum.id, curriculum]));
      setSubjects(subjectRows.map((subject) => {
        const curriculum = curriculaById.get(subject.curriculumId ?? "");
        const band = curriculumBand(curriculum);
        const name = optionLabel(subject);
        const curriculumName = curriculum ? optionLabel(curriculum) : "Curriculum not specified";
        return { id: subject.id, name, label: `${name} · ${band} · ${curriculumName}` };
      }));
      setClasses(classRows.map((schoolClass) => ({
        id: schoolClass.id,
        name: optionLabel(schoolClass),
        label: optionLabel(schoolClass),
      })));
    } catch {
      // The form still works with manually entered IDs when lookups fail.
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadOptions());
  }, [loadOptions]);

  function changeSubject(value: string) {
    setSubjectId(value);
    setRecentCodes([]);
    setCode("");
    setCodeMode("pick");
    setCodesError(null);
    setCodesLoading(Boolean(value));
  }

  useEffect(() => {
    let cancelled = false;
    if (!subjectId) return;

    fetch(`/api/developer/lessons/recent-codes?subjectId=${encodeURIComponent(subjectId)}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load lesson codes.");
        const data = (await response.json()) as { codes?: string[] };
        if (!cancelled) setRecentCodes(Array.isArray(data.codes) ? data.codes : []);
      })
      .catch(() => {
        if (!cancelled) setCodesError("Recent codes could not be loaded. You can still type a custom code.");
      })
      .finally(() => {
        if (!cancelled) setCodesLoading(false);
      });

    return () => { cancelled = true; };
  }, [subjectId]);

  function suggestCode(pattern?: string) {
    const source = pattern?.trim() || code.trim() || recentCodes[0] || "";
    if (!source) return;
    setCode(nextCodeFromPattern(source, recentCodes));
    setCodeMode("custom");
  }

  function chooseRecentCode(value: string) {
    if (value === "__custom__") {
      setCodeMode("custom");
      return;
    }
    if (!value) {
      setCode("");
      setCodeMode("pick");
      return;
    }
    suggestCode(value);
  }

  function updateObjective(index: number, patch: Partial<ObjectiveRow>) {
    setObjectives((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function updateMapping(index: number, patch: Partial<MappingRow>) {
    setMappings((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function updateSection(index: number, patch: Partial<SectionRow>) {
    setSections((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function buildPayload(): Record<string, unknown> {
    return {
      code: code.trim(),
      title: title.trim(),
      description: description.trim() || undefined,
      subjectId,
      classIds,
      minAge: Number(minAge),
      maxAge: Number(maxAge),
      difficulty: Number(difficulty),
      estimatedMinutes: Number(estimatedMinutes),
      xpReward: Number(xpReward),
      sortOrder: Number(sortOrder),
      objectives: objectives
        .filter((row) => row.description.trim())
        .map((row) => ({
          description: row.description.trim(),
          curriculumIndicatorId: row.curriculumIndicatorId.trim() || undefined,
          learningObjectiveId: row.learningObjectiveId.trim() || undefined,
        })),
      mappings: mappings
        .filter((row) => row.curriculumSubjectId.trim())
        .map((row) => ({
          curriculumSubjectId: row.curriculumSubjectId.trim(),
          strandId: row.strandId.trim() || undefined,
          subStrandId: row.subStrandId.trim() || undefined,
          contentStandardId: row.contentStandardId.trim() || undefined,
          curriculumIndicatorId: row.curriculumIndicatorId.trim() || undefined,
          learningObjectiveId: row.learningObjectiveId.trim() || undefined,
          sourceReference: row.sourceReference.trim() || undefined,
        })),
      sections: sections
        .filter((row) => row.title.trim())
        .map((row, index) => ({
          position: Number(row.position) || index + 1,
          title: row.title.trim(),
          content: row.content.trim() || undefined,
          examples: lines(row.examples),
          resources: lines(row.resources)
            .map((line) => {
              const [type = "", url = "", ...titleParts] = line.split("|").map((part) => part.trim());
              return { type, url, title: titleParts.join("|") || undefined };
            })
            .filter((resource) => RESOURCE_TYPES.has(resource.type) && resource.url.length > 0),
          exercises: lines(row.exercises)
            .map((line) => {
              const [prompt = "", ...answerParts] = line.split("|").map((part) => part.trim());
              return { prompt, expectedAnswer: answerParts.join("|") || undefined };
            })
            .filter((exercise) => exercise.prompt.length > 0),
        })),
    };
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || submittingRef.current || busy) return;

    const payload = buildPayload();
    const problems = validatePayload(payload);
    mappings.forEach((mapping, index) => {
      if (!mapping.curriculumSubjectId.trim()) {
        problems[`mappings.${index}.curriculumSubjectId`] = "Select a curriculum subject or remove this mapping.";
      }
    });
    if (Object.keys(problems).length > 0) {
      setError("Fix the highlighted fields before creating the lesson.");
      setErrorFields(problems);
      setCreatedId(null);
      return;
    }

    submittingRef.current = true;
    setBusy(true);
    setError(null);
    setErrorFields({});
    setCreatedId(null);
    try {
      const response = await post("/api/developer/lessons/builder", payload);
      if (!response.ok) {
        setError(response.error?.message ?? "Unable to create the lesson.");
        setErrorFields(response.error?.fields ?? {});
        return;
      }
      const lesson = response.lesson as { id?: string } | undefined;
      setCreatedId(lesson?.id ?? "created");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <DeveloperCsrfNotice csrfError={csrfError} />

      <form onSubmit={submit} className="space-y-5">
        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <h2 className="text-lg font-semibold text-foreground">Lesson details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <span className={labelClass}>Subject</span>
              <SearchableSelect
                id="lesson-subject"
                label="Subjects"
                value={subjectId}
                onChange={changeSubject}
                options={subjects.map((subject) => ({ id: subject.id, label: subject.label }))}
                placeholder="Select a subject"
              />
            </div>
            <div className="space-y-1">
              <span className={labelClass}>Code</span>
              <div className="flex gap-2">
                <SearchableSelect
                  id="lesson-code-pattern"
                  label="Recent lesson code patterns"
                  value={codeMode === "custom" ? "__custom__" : code}
                  onChange={chooseRecentCode}
                  options={[
                    ...recentCodes.map((recentCode) => ({ id: recentCode, label: recentCode })),
                    { id: "__custom__", label: "Type a custom code…" },
                  ]}
                  placeholder={codesLoading ? "Loading codes…" : subjectId ? "Choose a recent code pattern" : "Select a subject first"}
                  disabled={!subjectId || codesLoading}
                  allowClear={false}
                />
                <button
                  type="button"
                  onClick={() => suggestCode()}
                  disabled={!subjectId || (!code && recentCodes.length === 0)}
                  className="shrink-0 rounded-xl border border-foreground/15 px-3 py-2 text-xs text-foreground/70 disabled:opacity-40"
                >
                  Suggest new
                </button>
              </div>
              {codeMode === "custom" && (
                <input
                  aria-label="Lesson code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                  maxLength={60}
                  pattern="[a-z0-9_-]+"
                  placeholder="basic-4-fractions"
                  className={inputClass}
                />
              )}
              <span className="text-xs text-foreground/40">
                Pick a recent pattern and MAKENNA will generate an unused code, or type your own.
              </span>
              {codesError && <span className="text-xs text-amber-300">{codesError}</span>}
            </div>
          </div>
          <label className="block space-y-1">
            <span className={labelClass}>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} placeholder="Understanding fractions" className={inputClass} />
          </label>
          <label className="block space-y-1">
            <span className={labelClass}>Description</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className={inputClass} />
          </label>
          <div className="block space-y-1">
            <span className={labelClass}>School classes (optional)</span>
            <SearchableMultiSelect
              id="lesson-school-classes"
              label="School classes"
              values={classIds}
              onChange={setClassIds}
              options={classes.map((schoolClass) => ({ id: schoolClass.id, label: schoolClass.label }))}
              placeholder="Select school classes"
            />
            <span className="text-xs text-foreground/40">Leave empty to make the lesson available by age only.</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1"><span className={labelClass}>Min age</span><input type="number" min={3} max={18} value={minAge} onChange={(event) => setMinAge(event.target.value)} className={inputClass} /></label>
            <label className="space-y-1"><span className={labelClass}>Max age</span><input type="number" min={3} max={18} value={maxAge} onChange={(event) => setMaxAge(event.target.value)} className={inputClass} /></label>
            <label className="space-y-1"><span className={labelClass}>Difficulty</span><input type="number" min={1} max={5} value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className={inputClass} /></label>
            <label className="space-y-1"><span className={labelClass}>Minutes</span><input type="number" min={1} max={240} value={estimatedMinutes} onChange={(event) => setEstimatedMinutes(event.target.value)} className={inputClass} /></label>
            <label className="space-y-1"><span className={labelClass}>XP reward</span><input type="number" min={0} max={500} value={xpReward} onChange={(event) => setXpReward(event.target.value)} className={inputClass} /></label>
            <label className="space-y-1"><span className={labelClass}>Sort order</span><input type="number" min={0} max={10000} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className={inputClass} /></label>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Learning objectives</h2>
              <p className="text-xs text-foreground/45">Optional links to curriculum indicators or learning objectives.</p>
            </div>
            <button type="button" onClick={() => setObjectives((rows) => [...rows, { ...emptyObjective }])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
              <Plus className="size-3.5" aria-hidden /> Add
            </button>
          </div>
          {objectives.map((objective, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-foreground/10 bg-card p-4">
              <label className="block space-y-1">
                <span className={labelClass}>Objective</span>
                <textarea value={objective.description} onChange={(event) => updateObjective(index, { description: event.target.value })} rows={2} className={inputClass} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="block space-y-1">
                  <span className={labelClass}>Curriculum indicator</span>
                  <SearchableSelect
                    id={`objective-indicator-${index}`}
                    label="Curriculum indicators"
                    value={objective.curriculumIndicatorId}
                    onChange={(value) => updateObjective(index, { curriculumIndicatorId: value })}
                    options={taxonomy.indicators.map((option) => ({ id: option.id, label: option.label }))}
                    placeholder="Select a curriculum indicator"
                  />
                </div>
                <div className="block space-y-1">
                  <span className={labelClass}>Learning objective</span>
                  <SearchableSelect
                    id={`objective-learning-objective-${index}`}
                    label="Learning objectives"
                    value={objective.learningObjectiveId}
                    onChange={(value) => updateObjective(index, { learningObjectiveId: value })}
                    options={taxonomy.learningObjectives.filter((option) => option.curriculumIndicatorId === objective.curriculumIndicatorId).map((option) => ({ id: option.id, label: option.label }))}
                    placeholder="Select a learning objective"
                    disabled={!objective.curriculumIndicatorId}
                  />
                </div>
              </div>
              {objectives.length > 1 && (
                <button type="button" onClick={() => setObjectives((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-300">
                  <Trash2 className="size-3.5" aria-hidden /> Remove
                </button>
              )}
            </div>
          ))}
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Curriculum mapping</h2>
              <p className="text-xs text-foreground/45">Pick linked taxonomy entries with the dropdowns. Source-backed codes stay with the standard record.</p>
            </div>
            <button type="button" onClick={() => setMappings((rows) => [...rows, { ...emptyMapping }])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
              <Plus className="size-3.5" aria-hidden /> Add
            </button>
          </div>
          {taxonomyError && (
            <p className="text-xs text-amber-300">
              {taxonomyError}{" "}
              <Link href="/developer/curriculum/taxonomy" className="font-semibold underline">
                Open Curriculum taxonomy
              </Link>
            </p>
          )}
        {mappings.length === 0 && <p className="text-sm text-foreground/40">No mapping added. Internal lessons can be created without an official standard.</p>}
          {mappings.map((mapping, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-foreground/10 bg-card p-4 sm:grid-cols-2">
              <div className="block space-y-1">
                <span className={labelClass}>Curriculum subject *</span>
                <SearchableSelect
                  id={`mapping-curriculum-subject-${index}`}
                  label="Curriculum subjects"
                  value={mapping.curriculumSubjectId}
                  onChange={(value) => updateMapping(index, { curriculumSubjectId: value })}
                  options={taxonomy.curriculumSubjects.map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a curriculum subject"
                  disabled={taxonomyLoading}
                />
                {errorFields[`mappings.${index}.curriculumSubjectId`] && (
                  <span className="text-xs text-rose-300">{errorFields[`mappings.${index}.curriculumSubjectId`]}</span>
                )}
              </div>
              <div className="block space-y-1">
                <span className={labelClass}>Strand</span>
                <SearchableSelect
                  id={`mapping-strand-${index}`}
                  label="Strands"
                  value={mapping.strandId}
                  onChange={(value) => updateMapping(index, { strandId: value })}
                  options={taxonomy.strands.filter((option) => option.curriculumSubjectId === mapping.curriculumSubjectId).map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a strand"
                  disabled={!mapping.curriculumSubjectId}
                />
              </div>
              <div className="block space-y-1">
                <span className={labelClass}>Sub-strand</span>
                <SearchableSelect
                  id={`mapping-sub-strand-${index}`}
                  label="Sub-strands"
                  value={mapping.subStrandId}
                  onChange={(value) => updateMapping(index, { subStrandId: value })}
                  options={taxonomy.subStrands.filter((option) => option.strandId === mapping.strandId).map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a sub-strand"
                  disabled={!mapping.strandId}
                />
              </div>
              <div className="block space-y-1">
                <span className={labelClass}>Content standard</span>
                <SearchableSelect
                  id={`mapping-content-standard-${index}`}
                  label="Content standards"
                  value={mapping.contentStandardId}
                  onChange={(value) => updateMapping(index, { contentStandardId: value })}
                  options={taxonomy.contentStandards.filter((option) => option.subStrandId === mapping.subStrandId).map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a content standard"
                  disabled={!mapping.subStrandId}
                />
              </div>
              <div className="block space-y-1">
                <span className={labelClass}>Curriculum indicator</span>
                <SearchableSelect
                  id={`mapping-indicator-${index}`}
                  label="Curriculum indicators"
                  value={mapping.curriculumIndicatorId}
                  onChange={(value) => updateMapping(index, { curriculumIndicatorId: value })}
                  options={taxonomy.indicators.filter((option) => option.contentStandardId === mapping.contentStandardId).map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a curriculum indicator"
                  disabled={!mapping.contentStandardId}
                />
              </div>
              <div className="block space-y-1">
                <span className={labelClass}>Learning objective</span>
                <SearchableSelect
                  id={`mapping-learning-objective-${index}`}
                  label="Learning objectives"
                  value={mapping.learningObjectiveId}
                  onChange={(value) => updateMapping(index, { learningObjectiveId: value })}
                  options={taxonomy.learningObjectives.filter((option) => option.curriculumIndicatorId === mapping.curriculumIndicatorId).map((option) => ({ id: option.id, label: option.label }))}
                  placeholder="Select a learning objective"
                  disabled={!mapping.curriculumIndicatorId}
                />
              </div>
              <label className="block space-y-1 sm:col-span-2">
                <span className={labelClass}>Source reference</span>
                <input value={mapping.sourceReference} onChange={(event) => updateMapping(index, { sourceReference: event.target.value })} placeholder="Source reference" className={`${inputClass} sm:col-span-2`} />
              </label>
              <button type="button" onClick={() => setMappings((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-300 sm:col-span-2">
                <Trash2 className="size-3.5" aria-hidden /> Remove
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Sections</h2>
              <p className="text-xs text-foreground/45">
                Examples are one per line. Resources use <code>type|url|title</code>. Exercises use <code>prompt|expected answer</code>.
              </p>
            </div>
            <button type="button" onClick={() => setSections((rows) => [...rows, emptySection(rows.length + 1)])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
              <Plus className="size-3.5" aria-hidden /> Add
            </button>
          </div>
          {sections.map((section, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-foreground/10 bg-card p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <input type="number" min={1} value={section.position} onChange={(event) => updateSection(index, { position: Number(event.target.value) })} className={inputClass} aria-label="Section position" />
                <input value={section.title} onChange={(event) => updateSection(index, { title: event.target.value })} placeholder="Section title" className={`${inputClass} sm:col-span-2`} />
              </div>
              <textarea value={section.content} onChange={(event) => updateSection(index, { content: event.target.value })} placeholder="Section content" rows={4} className={inputClass} />
              <div className="grid gap-3 lg:grid-cols-3">
                <label className="space-y-1"><span className={labelClass}>Examples</span><textarea value={section.examples} onChange={(event) => updateSection(index, { examples: event.target.value })} rows={4} className={inputClass} /></label>
                <label className="space-y-1"><span className={labelClass}>Resources</span><textarea value={section.resources} onChange={(event) => updateSection(index, { resources: event.target.value })} rows={4} className={inputClass} /></label>
                <label className="space-y-1"><span className={labelClass}>Exercises</span><textarea value={section.exercises} onChange={(event) => updateSection(index, { exercises: event.target.value })} rows={4} className={inputClass} /></label>
              </div>
              {sections.length > 1 && (
                <button type="button" onClick={() => setSections((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-300">
                  <Trash2 className="size-3.5" aria-hidden /> Remove section
                </button>
              )}
            </div>
          ))}
        </section>

        {error && <Alert tone="error">{error}</Alert>}
        {Object.keys(errorFields).length > 0 && (
          <ul className="space-y-1 rounded-xl border border-rose-400/30 bg-rose-500/5 p-4 text-sm text-rose-200" aria-live="polite">
            {Object.entries(errorFields).map(([field, message]) => (
              <li key={field}>
                <span className="font-mono text-xs text-rose-300">{field}</span>: {message}
              </li>
            ))}
          </ul>
        )}
        {createdId && (
          <Alert tone="success">
            Draft lesson created. <Link href="/developer/lessons" className="underline">Open the lesson manager</Link> to submit it for review.
          </Alert>
        )}

        <button
          type="submit"
          disabled={!ready || busy}
          className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
        >
          {busy ? "Creating…" : "Create draft lesson"}
        </button>
      </form>
    </div>
  );
}
