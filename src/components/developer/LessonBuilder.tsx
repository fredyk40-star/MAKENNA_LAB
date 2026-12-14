"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Copy, FileUp, Plus, RotateCcw, Trash2, Wand2 } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { SearchableMultiSelect, SearchableSelect } from "@/components/developer/SearchableSelect";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { nextCodeFromPattern } from "@/lib/developer/code-suggestions";
import {
  LESSON_BUILDER_NUMBER_FIELDS,
  lines,
  nextSectionPosition,
  parseLessonBuilderNumbers,
  parseLessonDraftJson,
  type LessonDraft,
  type LessonBuilderNumberKey,
} from "@/lib/developer/lesson-form";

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
type ResourceType = "image" | "audio" | "video" | "pdf" | "text";
type ResourceRow = { type: ResourceType; url: string; title: string };
type ExerciseRow = { prompt: string; expectedAnswer: string; options: string; exerciseType: string };
type SectionRow = {
  position: number;
  title: string;
  content: string;
  examples: string;
  resources: ResourceRow[];
  exercises: ExerciseRow[];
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
const emptyResource = (): ResourceRow => ({ type: "text", url: "", title: "" });
const emptyExercise = (): ExerciseRow => ({ prompt: "", expectedAnswer: "", options: "", exerciseType: "single" });
const emptySection = (position: number): SectionRow => ({
  position,
  title: "",
  content: "",
  examples: "",
  resources: [],
  exercises: [],
});

const RESOURCE_TYPES: ResourceType[] = ["image", "audio", "video", "pdf", "text"];

const DRAFT_STORAGE_KEY = "makenna:lesson-builder-draft:v1";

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

type BuilderSnapshot = {
  code: string;
  codeMode: "pick" | "custom";
  title: string;
  description: string;
  subjectId: string;
  classIds: string[];
  minAge: string;
  maxAge: string;
  difficulty: string;
  estimatedMinutes: string;
  xpReward: string;
  sortOrder: string;
  objectives: ObjectiveRow[];
  mappings: MappingRow[];
  sections: SectionRow[];
};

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

function resourceType(value: unknown): ResourceType {
  return RESOURCE_TYPES.includes(value as ResourceType) ? (value as ResourceType) : "text";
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

function snapshotHasWork(snapshot: BuilderSnapshot): boolean {
  return Boolean(
    snapshot.title.trim() ||
    snapshot.code.trim() ||
    snapshot.description.trim() ||
    snapshot.subjectId ||
    snapshot.classIds.length ||
    snapshot.sections.some((section) =>
      section.title.trim() ||
      section.content.trim() ||
      section.examples.trim() ||
      section.resources.some((resource) => resource.url.trim()) ||
      section.exercises.some((exercise) => exercise.prompt.trim()),
    ) ||
    snapshot.objectives.some((objective) => objective.description.trim()) ||
    snapshot.mappings.some((mapping) => mapping.curriculumSubjectId.trim()),
  );
}

function readSnapshot(snapshot: BuilderSnapshot): BuilderSnapshot {
  return {
    code: typeof snapshot.code === "string" ? snapshot.code : "",
    codeMode: snapshot.codeMode === "custom" ? "custom" : "pick",
    title: typeof snapshot.title === "string" ? snapshot.title : "",
    description: typeof snapshot.description === "string" ? snapshot.description : "",
    subjectId: typeof snapshot.subjectId === "string" ? snapshot.subjectId : "",
    classIds: Array.isArray(snapshot.classIds) ? snapshot.classIds.filter((id): id is string => typeof id === "string") : [],
    minAge: typeof snapshot.minAge === "string" ? snapshot.minAge : "5",
    maxAge: typeof snapshot.maxAge === "string" ? snapshot.maxAge : "15",
    difficulty: typeof snapshot.difficulty === "string" ? snapshot.difficulty : "1",
    estimatedMinutes: typeof snapshot.estimatedMinutes === "string" ? snapshot.estimatedMinutes : "15",
    xpReward: typeof snapshot.xpReward === "string" ? snapshot.xpReward : "20",
    sortOrder: typeof snapshot.sortOrder === "string" ? snapshot.sortOrder : "0",
    objectives: Array.isArray(snapshot.objectives)
      ? snapshot.objectives.map((row) => ({
          description: typeof row?.description === "string" ? row.description : "",
          curriculumIndicatorId: typeof row?.curriculumIndicatorId === "string" ? row.curriculumIndicatorId : "",
          learningObjectiveId: typeof row?.learningObjectiveId === "string" ? row.learningObjectiveId : "",
        }))
      : [{ ...emptyObjective }],
    mappings: Array.isArray(snapshot.mappings)
      ? snapshot.mappings.map((row) => ({
          curriculumSubjectId: typeof row?.curriculumSubjectId === "string" ? row.curriculumSubjectId : "",
          strandId: typeof row?.strandId === "string" ? row.strandId : "",
          subStrandId: typeof row?.subStrandId === "string" ? row.subStrandId : "",
          contentStandardId: typeof row?.contentStandardId === "string" ? row.contentStandardId : "",
          curriculumIndicatorId: typeof row?.curriculumIndicatorId === "string" ? row.curriculumIndicatorId : "",
          learningObjectiveId: typeof row?.learningObjectiveId === "string" ? row.learningObjectiveId : "",
          sourceReference: typeof row?.sourceReference === "string" ? row.sourceReference : "",
        }))
      : [],
    sections: Array.isArray(snapshot.sections) && snapshot.sections.length
      ? snapshot.sections.map((row, index) => ({
          position: Number.isInteger(row?.position) ? Number(row.position) : index + 1,
          title: typeof row?.title === "string" ? row.title : "",
          content: typeof row?.content === "string" ? row.content : "",
          examples: typeof row?.examples === "string" ? row.examples : "",
          resources: Array.isArray(row?.resources)
            ? row.resources.map((resource) => ({
                type: resourceType(resource?.type),
                url: typeof resource?.url === "string" ? resource.url : "",
                title: typeof resource?.title === "string" ? resource.title : "",
              }))
            : [],
          exercises: Array.isArray(row?.exercises)
            ? row.exercises.map((exercise) => ({
                prompt: typeof exercise?.prompt === "string" ? exercise.prompt : "",
                expectedAnswer: typeof exercise?.expectedAnswer === "string" ? exercise.expectedAnswer : "",
                options: Array.isArray(exercise?.options)
                  ? exercise.options.join(", ")
                  : typeof exercise?.options === "string"
                    ? exercise.options
                    : "",
                exerciseType: typeof exercise?.exerciseType === "string" ? exercise.exerciseType : "single",
              }))
            : [],
        }))
      : [emptySection(1)],
  };
}

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";
const hintClass = "text-[11px] font-normal normal-case tracking-normal text-foreground/35";

export function LessonBuilder() {
  const { post, ready, csrfError } = useAuthFetch();
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [optionsError, setOptionsError] = useState<string | null>(null);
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
  const [hydrated, setHydrated] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [aiNotes, setAiNotes] = useState("");
  const [aiSectionCount, setAiSectionCount] = useState("3");
  const [draftJson, setDraftJson] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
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
        const [curriculumSubjects, strands, subStrands, contentStandards, indicators, learningObjectives, subjectRows, curricula] = await Promise.all([
          loadDeveloperOptions("/api/developer/curriculumSubjects"),
          loadDeveloperOptions("/api/developer/strands"),
          loadDeveloperOptions("/api/developer/subStrands"),
          loadDeveloperOptions("/api/developer/contentStandards"),
          loadDeveloperOptions("/api/developer/curriculumIndicators"),
          loadDeveloperOptions("/api/developer/learningObjectives"),
          loadDeveloperOptions("/api/developer/subjects"),
          loadDeveloperOptions("/api/developer/curriculum"),
        ]);
        const subjectsById = new Map(subjectRows.map((subject) => [subject.id, subject]));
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
          const subject = subjectsById.get(row.subjectId ?? "");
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
  }, []);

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
      setOptionsError(null);
    } catch {
      setOptionsError("Subjects and school classes could not be loaded. Refresh before choosing a subject.");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadOptions());
  }, [loadOptions]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      try {
        const stored = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (stored) {
          const parsed: unknown = JSON.parse(stored);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            const snapshot = readSnapshot(parsed as BuilderSnapshot);
            if (snapshotHasWork(snapshot)) {
              setCode(snapshot.code);
              setCodeMode(snapshot.codeMode);
              setTitle(snapshot.title);
              setDescription(snapshot.description);
              setSubjectId(snapshot.subjectId);
              setClassIds(snapshot.classIds);
              setMinAge(snapshot.minAge);
              setMaxAge(snapshot.maxAge);
              setDifficulty(snapshot.difficulty);
              setEstimatedMinutes(snapshot.estimatedMinutes);
              setXpReward(snapshot.xpReward);
              setSortOrder(snapshot.sortOrder);
              setObjectives(snapshot.objectives);
              setMappings(snapshot.mappings);
              setSections(snapshot.sections);
              setRestoredDraft(true);
            }
          }
        }
      } catch {
        // A corrupt local draft must never block authoring.
      }
      if (!cancelled) setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const snapshot = useMemo<BuilderSnapshot>(() => ({
    code,
    codeMode,
    title,
    description,
    subjectId,
    classIds,
    minAge,
    maxAge,
    difficulty,
    estimatedMinutes,
    xpReward,
    sortOrder,
    objectives,
    mappings,
    sections,
  }), [
    code, codeMode, title, description, subjectId, classIds, minAge, maxAge,
    difficulty, estimatedMinutes, xpReward, sortOrder, objectives, mappings, sections,
  ]);
  const hasWork = useMemo(() => snapshotHasWork(snapshot), [snapshot]);

  useEffect(() => {
    if (!hydrated || createdId) return;
    const timer = window.setTimeout(() => {
      try {
        if (snapshotHasWork(snapshot)) {
          window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(snapshot));
        } else {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        }
      } catch {
        // Storage may be unavailable (private mode); authoring still works.
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [hydrated, createdId, snapshot]);

  useEffect(() => {
    if (!hydrated || createdId || !hasWork) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hydrated, createdId, hasWork]);

  function clearDraft() {
    setCode("");
    setCodeMode("pick");
    setTitle("");
    setDescription("");
    setSubjectId("");
    setClassIds([]);
    setMinAge("5");
    setMaxAge("15");
    setDifficulty("1");
    setEstimatedMinutes("15");
    setXpReward("20");
    setSortOrder("0");
    setObjectives([{ ...emptyObjective }]);
    setMappings([]);
    setSections([emptySection(1)]);
    setError(null);
    setErrorFields({});
    setCreatedId(null);
    setRestoredDraft(false);
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }
  }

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

  function removeSection(index: number) {
    setSections((rows) => rows.filter((_, rowIndex) => rowIndex !== index).map((row, rowIndex) => ({
      ...row,
      position: rowIndex + 1,
    })));
  }

  function updateResource(sectionIndex: number, resourceIndex: number, patch: Partial<ResourceRow>) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, resources: row.resources.map((resource, itemIndex) => itemIndex === resourceIndex ? { ...resource, ...patch } : resource) }
      : row));
  }

  function addResource(sectionIndex: number) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, resources: [...row.resources, emptyResource()] }
      : row));
  }

  function removeResource(sectionIndex: number, resourceIndex: number) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, resources: row.resources.filter((_, itemIndex) => itemIndex !== resourceIndex) }
      : row));
  }

  function updateExercise(sectionIndex: number, exerciseIndex: number, patch: Partial<ExerciseRow>) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, exercises: row.exercises.map((exercise, itemIndex) => itemIndex === exerciseIndex ? { ...exercise, ...patch } : exercise) }
      : row));
  }

  function addExercise(sectionIndex: number) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, exercises: [...row.exercises, emptyExercise()] }
      : row));
  }

  function removeExercise(sectionIndex: number, exerciseIndex: number) {
    setSections((rows) => rows.map((row, rowIndex) => rowIndex === sectionIndex
      ? { ...row, exercises: row.exercises.filter((_, itemIndex) => itemIndex !== exerciseIndex) }
      : row));
  }

  function buildPayload(numbers: Record<LessonBuilderNumberKey, number>): Record<string, unknown> {
    return {
      code: code.trim(),
      title: title.trim(),
      description: description.trim() || undefined,
      subjectId,
      classIds,
      minAge: numbers.minAge,
      maxAge: numbers.maxAge,
      difficulty: numbers.difficulty,
      estimatedMinutes: numbers.estimatedMinutes,
      xpReward: numbers.xpReward,
      sortOrder: numbers.sortOrder,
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
        .map((row) => ({
          position: Number(row.position) || 1,
          title: row.title.trim(),
          content: row.content.trim() || undefined,
          examples: lines(row.examples),
          resources: row.resources
            .filter((resource) => resource.url.trim())
            .map((resource) => ({
              type: resource.type,
              url: resource.url.trim(),
              title: resource.title.trim() || undefined,
            })),
          exercises: row.exercises
            .filter((exercise) => exercise.prompt.trim())
            .map((exercise) => ({
              prompt: exercise.prompt.trim(),
              expectedAnswer: exercise.expectedAnswer.trim() || undefined,
                             options: exercise.options
                 .split(/[\n,]/)
                 .map((item) => item.trim())
                 .filter(Boolean),
               exerciseType: exercise.exerciseType || "single",
             })),
        })),
    };
  }

  function applyDraft(draft: LessonDraft) {
    if (draft.code) {
      setCode(draft.code);
      setCodeMode("custom");
    }
    setTitle(draft.title);
    if (draft.description !== undefined) setDescription(draft.description);
    if (draft.minAge !== undefined) setMinAge(String(draft.minAge));
    if (draft.maxAge !== undefined) setMaxAge(String(draft.maxAge));
    if (draft.difficulty !== undefined) setDifficulty(String(draft.difficulty));
    if (draft.estimatedMinutes !== undefined) setEstimatedMinutes(String(draft.estimatedMinutes));
    if (draft.xpReward !== undefined) setXpReward(String(draft.xpReward));
    if (draft.sortOrder !== undefined) setSortOrder(String(draft.sortOrder));
    setSections(draft.sections.map((section) => ({
      position: section.position,
      title: section.title,
      content: section.content ?? "",
      examples: section.examples.join("\n"),
      resources: section.resources.map((resource) => ({
        type: resource.type,
        url: resource.url,
        title: resource.title ?? "",
      })),
                    exercises: section.exercises.map((exercise) => ({
                prompt: exercise.prompt,
                expectedAnswer: exercise.expectedAnswer ?? "",
                options: Array.isArray(exercise.options) ? exercise.options.join(", ") : (exercise.options ?? ""),
                exerciseType: exercise.exerciseType ?? "single",
              })),
    })));
    setError(null);
    setErrorFields({});
    setDraftNotice(
      `Loaded "${draft.title}" with ${draft.sections.length} section${draft.sections.length === 1 ? "" : "s"}. Choose a subject, review the fields, then create the draft.`,
    );
  }

  function loadDraftJson() {
    const result = parseLessonDraftJson(draftJson);
    if (!result.ok) {
      setDraftError(result.error);
      setDraftNotice(null);
      return;
    }
    setDraftError(null);
    applyDraft(result.draft);
    setDraftJson("");
  }

  function buildAiPrompt() {
    const count = Math.min(10, Math.max(1, Number(aiSectionCount) || 3));
    const subject = subjects.find((item) => item.id === subjectId);
    const curriculumSubject = taxonomy.curriculumSubjects.find((item) => item.id === mappings[0]?.curriculumSubjectId);
    const selectedClasses = classes
      .filter((option) => classIds.includes(option.id))
      .map((option) => option.label);
    const mappingSummary = mappings
      .filter((mapping) =>
        [
          mapping.curriculumSubjectId,
          mapping.strandId,
          mapping.subStrandId,
          mapping.contentStandardId,
          mapping.curriculumIndicatorId,
          mapping.learningObjectiveId,
          mapping.sourceReference,
        ].some((value) => value.trim()),
      )
      .map((mapping, index) => {
        const pick = (items: TaxonomyOption[], id: string) => items.find((item) => item.id === id)?.label ?? "";
        const parts = [
          pick(taxonomy.curriculumSubjects, mapping.curriculumSubjectId),
          pick(taxonomy.strands, mapping.strandId),
          pick(taxonomy.subStrands, mapping.subStrandId),
          pick(taxonomy.contentStandards, mapping.contentStandardId),
          pick(taxonomy.indicators, mapping.curriculumIndicatorId),
          pick(taxonomy.learningObjectives, mapping.learningObjectiveId),
        ].filter(Boolean);
        const ref = mapping.sourceReference.trim();
        return `- Mapping ${index + 1}: ${parts.join(" > ") || "(not selected)"}${ref ? ` [ref: ${ref}]` : ""}`;
      });
    const objectiveSummary = objectives
      .map((objective) => objective.description.trim())
      .filter(Boolean)
      .map((objective) => `- ${objective}`);
    const sectionSummary = sections
      .filter((section) => section.title.trim() || section.content.trim() || section.examples.trim() || section.exercises.some((e) => e.prompt.trim()) || section.resources.some((r) => r.url.trim() || r.title.trim()))
      .map((section, index) => {
        const exampleLines = lines(section.examples);
        const exerciseLines = section.exercises
          .map((exercise) => exercise.prompt.trim())
          .filter(Boolean)
          .map((prompt, promptIndex) => {
            const answer = section.exercises[promptIndex]?.expectedAnswer.trim();
            return `    - ${prompt}${answer ? ` (expected: ${answer})` : ""}`;
          });
        const resourceLines = section.resources
          .filter((resource) => resource.url.trim() || resource.title.trim())
          .map((resource) => `    - ${resource.type}: ${resource.title.trim() || resource.url.trim()}${resource.url.trim() ? ` (${resource.url.trim()})` : ""}`);
        return [
          `- Section ${index + 1}: ${section.title.trim() || "(untitled)"}`,
          section.content.trim() ? `  Content: ${section.content.trim()}` : "",
          exampleLines.length ? `  Examples: ${exampleLines.join(" | ")}` : "",
          exerciseLines.length ? "  Exercises:\n" + exerciseLines.join("\n") : "",
          resourceLines.length ? "  Resources:\n" + resourceLines.join("\n") : "",
        ].filter(Boolean).join("\n");
      });

    const details = [
      `Title: ${title.trim() || "(not set)"}`,
      `Subject: ${subject?.label ?? subject?.name ?? "(not selected)"}`,
      curriculumSubject ? `Curriculum subject: ${curriculumSubject.label}` : "",
      selectedClasses.length ? `Classes/levels: ${selectedClasses.join(", ")}` : "",
      `Age range: ${minAge || "?"}-${maxAge || "?"}`,
      `Difficulty: ${difficulty || "?"} (1-5)`,
      `Estimated minutes: ${estimatedMinutes || "?"}`,
      `XP reward: ${xpReward || "?"}`,
      description.trim() ? `Description: ${description.trim()}` : "",
    ].filter(Boolean);

    const shapeExample = {
      title: title.trim() || "Lesson title",
      description: description.trim() || "Short child-friendly description.",
      minAge: Number(minAge) || 7,
      maxAge: Number(maxAge) || 9,
      difficulty: Number(difficulty) || 2,
      estimatedMinutes: Number(estimatedMinutes) || 15,
      xpReward: Number(xpReward) || 20,
      objectives: objectiveSummary.length
        ? objectives.map((o) => o.description.trim()).filter(Boolean)
        : ["State one clear learning objective."],
      sections: [
        {
          title: "Section title",
          content: "Child-friendly explanation that matches the lesson details above.",
          examples: ["A concrete example that matches this lesson topic."],
          resources: [],
          exercises: [{ prompt: "A question that checks understanding of this section.", expectedAnswer: "Short answer" }],
        },
      ],
    };

    return [
      "You are drafting a MAKENNA LAB lesson for children.",
      "Use the lesson details below as the source of truth. Do NOT invent a different topic or subject.",
      "Return ONLY a JSON object, with no markdown fences or commentary.",
      "",
      "Lesson details (from the developer form):",
      ...details.map((line) => `- ${line}`),
      objectiveSummary.length ? "- Learning objectives:" : "",
      ...objectiveSummary,
      mappingSummary.length ? "- Curriculum mappings:" : "",
      ...mappingSummary,
      sectionSummary.length ? "- Existing section draft/content to respect and improve:" : "",
      ...sectionSummary,
      "",
      "Task:",
      `Create or refine ${count} section${count === 1 ? "" : "s"} for this exact lesson. Keep the topic aligned to the title/description/details above.`,
      "Each section should include age-appropriate content. Include at least one example and one exercise per section where sensible.",
      "Resources are optional; never invent unsafe links. Allowed resource types: image, audio, video, pdf, text.",
      "Use the same JSON field names shown in this shape:",
      JSON.stringify(shapeExample, null, 2),
      "",
      "Developer notes / extra instructions:",
      aiNotes.trim() || "(none)",
    ].filter((line, index, arr) => !(line === "" && arr[index - 1] === "")).join("\n");
  }

  async function copyAiPrompt() {
    const prompt = buildAiPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
      setDraftError(null);
      setDraftNotice("AI drafting prompt copied. It includes the lesson details you entered. Paste the AI's JSON reply below.");
    } catch {
      setDraftError("The prompt could not be copied. Allow clipboard access or copy it from the preview.");
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || submittingRef.current || busy) return;

    const parsedNumbers = parseLessonBuilderNumbers({
      minAge,
      maxAge,
      difficulty,
      estimatedMinutes,
      xpReward,
      sortOrder,
    });
    if (!parsedNumbers.ok) {
      setError("Fix the highlighted number fields before creating the lesson.");
      setErrorFields(parsedNumbers.errors);
      setCreatedId(null);
      return;
    }

    const payload = buildPayload(parsedNumbers.values);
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
      setRestoredDraft(false);
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage failures.
      }
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <DeveloperCsrfNotice csrfError={csrfError} />
      {optionsError && <Alert tone="error">{optionsError}</Alert>}
      {restoredDraft && !createdId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/25 bg-sky-400/5 p-4">
          <p className="text-sm text-sky-600">
            An unfinished lesson draft was restored from this browser. Submitting clears it automatically.
          </p>
          <button
            type="button"
            onClick={clearDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 px-3 py-2 text-xs font-medium text-sky-600"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Discard draft
          </button>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-card p-5">
          <h2 className="text-lg font-semibold text-foreground">Lesson details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <span className={labelClass}>Subject</span>
              <SearchableSelect
                id="lesson-subject"
                label="Subjects"
                value={subjectId}
                onChange={changeSubject}
                options={subjects.map((subject) => ({ id: subject.id, label: subject.label }))}
                placeholder={optionsError ? "Subjects unavailable" : "Select a subject"}
              />
              {errorFields.subjectId && <span className="text-xs text-rose-600">{errorFields.subjectId}</span>}
            </div>
            <div className="min-w-0 space-y-1">
              <span className={labelClass}>Code</span>
              <div className="flex min-w-0 items-stretch gap-2">
                <div className="min-w-0 flex-1">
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
                </div>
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
              {codesError && <span className="text-xs text-amber-600">{codesError}</span>}
              {errorFields.code && <span className="text-xs text-rose-600">{errorFields.code}</span>}
            </div>
          </div>
          <label className="block space-y-1">
            <span className={labelClass}>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} placeholder="Understanding fractions" className={inputClass} />
            {errorFields.title && <span className="text-xs text-rose-600">{errorFields.title}</span>}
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
            <label className="space-y-1">
              <span className={labelClass}>Min age <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.minAge.hint})</span></span>
              <input type="number" min={3} max={18} value={minAge} onChange={(event) => setMinAge(event.target.value)} className={inputClass} />
              {errorFields.minAge && <span className="text-xs text-rose-600">{errorFields.minAge}</span>}
            </label>
            <label className="space-y-1">
              <span className={labelClass}>Max age <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.maxAge.hint})</span></span>
              <input type="number" min={3} max={18} value={maxAge} onChange={(event) => setMaxAge(event.target.value)} className={inputClass} />
              {errorFields.maxAge && <span className="text-xs text-rose-600">{errorFields.maxAge}</span>}
            </label>
            <label className="space-y-1">
              <span className={labelClass}>Difficulty <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.difficulty.hint})</span></span>
              <input type="number" min={1} max={5} value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className={inputClass} />
              {errorFields.difficulty && <span className="text-xs text-rose-600">{errorFields.difficulty}</span>}
            </label>
            <label className="space-y-1">
              <span className={labelClass}>Minutes <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.estimatedMinutes.hint})</span></span>
              <input type="number" min={1} max={240} value={estimatedMinutes} onChange={(event) => setEstimatedMinutes(event.target.value)} className={inputClass} />
              {errorFields.estimatedMinutes && <span className="text-xs text-rose-600">{errorFields.estimatedMinutes}</span>}
            </label>
            <label className="space-y-1">
              <span className={labelClass}>XP reward <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.xpReward.hint})</span></span>
              <input type="number" min={0} max={500} value={xpReward} onChange={(event) => setXpReward(event.target.value)} className={inputClass} />
              {errorFields.xpReward && <span className="text-xs text-rose-600">{errorFields.xpReward}</span>}
            </label>
            <label className="space-y-1">
              <span className={labelClass}>Sort order <span className={hintClass}>({LESSON_BUILDER_NUMBER_FIELDS.sortOrder.hint})</span></span>
              <input type="number" min={0} max={10000} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className={inputClass} />
              {errorFields.sortOrder && <span className="text-xs text-rose-600">{errorFields.sortOrder}</span>}
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-indigo-400/20 bg-indigo-400/[0.04] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Draft with AI or JSON</h2>
              <p className="mt-1 text-sm text-foreground/55">
                Copy a structured prompt into your AI tool, then paste its JSON reply here. Nothing is created until
                you review the fields and submit; the server validates every section again.
              </p>
            </div>
            <span className="rounded-full border border-indigo-400/25 bg-indigo-400/10 px-3 py-1.5 text-xs text-indigo-100">
              Optional
            </span>
          </div>
          {draftError && <Alert tone="error">{draftError}</Alert>}
          {draftNotice && <Alert tone="success">{draftNotice}</Alert>}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_10rem] lg:items-end">
            <label className="block space-y-1">
              <span className={labelClass}>Your request or source material for the AI</span>
              <textarea
                value={aiNotes}
                onChange={(event) => setAiNotes(event.target.value)}
                rows={3}
                placeholder="Describe the learning goals, age band, lesson notes, desired difficulty, and anything the AI should emphasize."
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className={labelClass}>Sections</span>
              <input
                type="number"
                min={1}
                max={10}
                value={aiSectionCount}
                onChange={(event) => setAiSectionCount(event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void copyAiPrompt()}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-400/10 px-4 py-2.5 text-sm font-medium text-indigo-100"
            >
              <Copy className="size-4" aria-hidden /> Copy AI drafting prompt
            </button>
            <details className="rounded-xl border border-foreground/12 bg-foreground/[0.03] px-3 py-2 text-xs text-foreground/55">
              <summary className="cursor-pointer select-none">Preview the prompt (includes your lesson details) and JSON shape</summary>
              <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-5 text-foreground/55">
                {buildAiPrompt()}
              </pre>
            </details>
          </div>
          <label className="block space-y-1">
            <span className={labelClass}>Lesson draft JSON</span>
            <textarea
              value={draftJson}
              onChange={(event) => setDraftJson(event.target.value)}
              rows={7}
              placeholder='Paste the AI-generated JSON object here, for example { "title": "…", "sections": [...] }.'
              className={`${inputClass} font-mono text-xs`}
              aria-label="Lesson draft JSON"
            />
          </label>
          <button
            type="button"
            onClick={loadDraftJson}
            disabled={!draftJson.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
          >
            <FileUp className="size-4" aria-hidden /> Validate and load draft
          </button>
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-card p-5">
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
                <button type="button" onClick={() => setObjectives((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-600">
                  <Trash2 className="size-3.5" aria-hidden /> Remove
                </button>
              )}
            </div>
          ))}
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-card p-5">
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
            <p className="text-xs text-amber-600">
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
                  <span className="text-xs text-rose-600">{errorFields[`mappings.${index}.curriculumSubjectId`]}</span>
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
              <button type="button" onClick={() => setMappings((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1 text-xs text-rose-600 sm:col-span-2">
                <Trash2 className="size-3.5" aria-hidden /> Remove
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Sections</h2>
              <p className="text-xs text-foreground/45">
                Add examples, links and exercises as separate rows. Examples are one per line.
              </p>
            </div>
            <button type="button" onClick={() => setSections((rows) => [...rows, emptySection(nextSectionPosition(rows))])} className="inline-flex items-center gap-1 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70">
              <Plus className="size-3.5" aria-hidden /> Add
            </button>
          </div>
          {sections.map((section, index) => (
            <div key={index} className="space-y-4 rounded-xl border border-foreground/10 bg-card p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className={labelClass}>Position</span>
                  <input type="number" min={1} max={500} value={section.position} onChange={(event) => updateSection(index, { position: Number(event.target.value) })} className={inputClass} aria-label="Section position" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className={labelClass}>Section title</span>
                  <input value={section.title} onChange={(event) => updateSection(index, { title: event.target.value })} placeholder="Section title" className={inputClass} />
                </label>
              </div>
              {errorFields[`sections.${index}.position`] && <p className="text-xs text-rose-600">{errorFields[`sections.${index}.position`]}</p>}
              <label className="block space-y-1">
                <span className={labelClass}>Content</span>
                <textarea value={section.content} onChange={(event) => updateSection(index, { content: event.target.value })} placeholder="Section content" rows={4} className={inputClass} />
              </label>
              <label className="block space-y-1">
                <span className={labelClass}>Examples (one per line)</span>
                <textarea value={section.examples} onChange={(event) => updateSection(index, { examples: event.target.value })} rows={3} className={inputClass} />
              </label>

              <div className="space-y-2 rounded-xl border border-foreground/10 bg-foreground/[0.02] p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className={labelClass}>Resources</span>
                  <button type="button" onClick={() => addResource(index)} className="inline-flex items-center gap-1 text-xs text-emerald-600">
                    <Plus className="size-3.5" aria-hidden /> Add resource
                  </button>
                </div>
                {section.resources.length === 0 ? (
                  <p className="text-xs text-foreground/40">No links or files attached.</p>
                ) : section.resources.map((resource, resourceIndex) => (
                  <div key={resourceIndex} className="grid gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Type</span>
                      <select
                        value={resource.type}
                        onChange={(event) => updateResource(index, resourceIndex, { type: resourceType(event.target.value) })}
                        className={inputClass}
                      >
                        {RESOURCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">URL</span>
                      <input
                        value={resource.url}
                        onChange={(event) => updateResource(index, resourceIndex, { url: event.target.value })}
                        placeholder="https://… or /internal/path"
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Title (optional)</span>
                      <input
                        value={resource.title}
                        onChange={(event) => updateResource(index, resourceIndex, { title: event.target.value })}
                        placeholder="Resource title"
                        className={inputClass}
                      />
                    </label>
                    <button
                      type="button"
                      aria-label="Remove resource"
                      onClick={() => removeResource(index, resourceIndex)}
                      className="mb-0.5 rounded-lg border border-foreground/15 p-2.5 text-foreground/50 hover:border-rose-400/40 hover:text-rose-600"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                    {errorFields[`sections.${index}.resources.${resourceIndex}.url`] && (
                      <p className="text-xs text-rose-600 sm:col-span-4">{errorFields[`sections.${index}.resources.${resourceIndex}.url`]}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2 rounded-xl border border-foreground/10 bg-foreground/[0.02] p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className={labelClass}>Exercises</span>
                  <button type="button" onClick={() => addExercise(index)} className="inline-flex items-center gap-1 text-xs text-emerald-600">
                    <Plus className="size-3.5" aria-hidden /> Add exercise
                  </button>
                </div>
                {section.exercises.length === 0 ? (
                  <p className="text-xs text-foreground/40">No practice questions yet.</p>
                ) : section.exercises.map((exercise, exerciseIndex) => (
                  <div key={exerciseIndex} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Prompt</span>
                      <input
                        value={exercise.prompt}
                        onChange={(event) => updateExercise(index, exerciseIndex, { prompt: event.target.value })}
                        placeholder="Practice question"
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Expected answer (optional)</span>
                      <input
                        value={exercise.expectedAnswer}
                        onChange={(event) => updateExercise(index, exerciseIndex, { expectedAnswer: event.target.value })}
                        placeholder="Answer"
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Options (comma-separated, optional)</span>
                      <input
                        value={exercise.options}
                        onChange={(event) => updateExercise(index, exerciseIndex, { options: event.target.value })}
                        placeholder="A, B, C"
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-foreground/45">Type</span>
                      <select
                        value={exercise.exerciseType}
                        onChange={(event) => updateExercise(index, exerciseIndex, { exerciseType: event.target.value })}
                        className={inputClass}
                      >
                        <option value="single">Single choice</option>
                        <option value="multi">Multiple choice</option>
                        <option value="order">Ordering</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      aria-label="Remove exercise"
                      onClick={() => removeExercise(index, exerciseIndex)}
                      className="mb-0.5 rounded-lg border border-foreground/15 p-2.5 text-foreground/50 hover:border-rose-400/40 hover:text-rose-600"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                ))}
              </div>

              {sections.length > 1 && (
                <button type="button" onClick={() => removeSection(index)} className="inline-flex items-center gap-1 text-xs text-rose-600">
                  <Trash2 className="size-3.5" aria-hidden /> Remove section
                </button>
              )}
            </div>
          ))}
        </section>

        {error && <Alert tone="error">{error}</Alert>}
        {Object.keys(errorFields).length > 0 && (
          <ul className="space-y-1 rounded-xl border border-rose-400/30 bg-rose-500/5 p-4 text-sm text-rose-600" aria-live="polite">
            {Object.entries(errorFields).map(([field, message]) => (
              <li key={field}>
                <span className="font-mono text-xs text-rose-600">{field}</span>: {message}
              </li>
            ))}
          </ul>
        )}
        {createdId && (
          <Alert tone="success">
            Draft lesson created. <Link href="/developer/lessons" className="underline">Open the lesson manager</Link> to submit it for review.
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!ready || busy}
            className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
          >
            {busy ? "Creating…" : "Create draft lesson"}
          </button>
          {hasWork && !createdId && (
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 px-4 py-2.5 text-sm text-foreground/65"
            >
              <RotateCcw className="size-4" aria-hidden /> Clear form and saved draft
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-foreground/40">
            <Wand2 className="size-3.5" aria-hidden /> Drafts autosave in this browser until you submit.
          </span>
        </div>
      </form>
    </div>
  );
}
