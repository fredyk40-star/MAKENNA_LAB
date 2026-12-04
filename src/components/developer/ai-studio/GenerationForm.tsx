"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";

import { Alert, Field, inputClass } from "@/components/auth/AuthFields";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { controlClass, loadOptions, messageFrom, optionLabel } from "./api";
import type { AuthFetch, GenerationType, GenerationValues, OptionRecord, StudioConfig } from "./types";

type OptionKey =
  | "educationLevels"
  | "classes"
  | "ageGroups"
  | "subjects"
  | "curriculum"
  | "curriculumSubjects";

const optionPaths: Record<OptionKey, string> = {
  educationLevels: "/api/developer/educationLevels",
  classes: "/api/developer/classes",
  ageGroups: "/api/developer/ageGroups",
  subjects: "/api/developer/subjects",
  curriculum: "/api/developer/curriculum",
  curriculumSubjects: "/api/developer/curriculumSubjects",
};

type OptionListState = { key: string; items: OptionRecord[]; error: boolean };

const strandPath = "/api/developer/strands";
const subStrandPath = "/api/developer/subStrands";
const contentStandardPath = "/api/developer/contentStandards";
const indicatorPath = "/api/developer/curriculumIndicators";

const optionKeys = Object.keys(optionPaths) as OptionKey[];

function emptyOptions(): Record<OptionKey, OptionRecord[]> {
  return {
    educationLevels: [],
    classes: [],
    ageGroups: [],
    subjects: [],
    curriculum: [],
    curriculumSubjects: [],
  };
}

/** Indicators hang off content standards, which hang off the chosen sub-strand. */
async function loadIndicators(subStrandId: string): Promise<OptionRecord[]> {
  const standards = await loadOptions(contentStandardPath, subStrandId);
  const results = await Promise.all(
    standards.map((standard) => loadOptions(indicatorPath, standard.id).catch(() => [] as OptionRecord[])),
  );
  return results.flat();
}

const initialValues: GenerationValues = {
  type: "lesson",
  educationLevelId: "",
  classId: "",
  ageGroupId: "",
  subjectId: "",
  curriculumSubjectId: "",
  strandId: "",
  subStrandId: "",
  curriculumIndicatorId: "",
  topic: "",
  difficulty: 1,
  durationMinutes: 30,
  notes: "",
};

function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  required = false,
  placeholder = "Select…",
  hint,
  loading = false,
}: {
  id: string;
  label: string;
  value: string;
  options: OptionRecord[];
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  loading?: boolean;
}) {
  return (
    <Field label={`${label}${required ? " *" : ""}`} htmlFor={id} hint={hint}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={controlClass}
        required={required}
        disabled={loading}
      >
        <option value="">{loading ? "Loading…" : placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {optionLabel(option)}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function GenerationForm({
  auth,
  config,
  onGenerated,
}: {
  auth: AuthFetch;
  config: StudioConfig | null;
  onGenerated: () => void;
}) {
  const [values, setValues] = useState<GenerationValues>(initialValues);
  const [curriculumFilterId, setCurriculumFilterId] = useState("");
  const [options, setOptions] = useState<Record<OptionKey, OptionRecord[]>>(emptyOptions);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [strandList, setStrandList] = useState<OptionListState | null>(null);
  const [subStrandList, setSubStrandList] = useState<OptionListState | null>(null);
  const [indicatorList, setIndicatorList] = useState<OptionListState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const loadOptionsData = useCallback(async () => {
    setOptionsLoading(true);
    const results = await Promise.allSettled(optionKeys.map((key) => loadOptions(optionPaths[key])));
    const next = emptyOptions();
    const failed: string[] = [];
    results.forEach((result, index) => {
      const key = optionKeys[index];
      if (result.status === "fulfilled") next[key] = result.value;
      else failed.push(key);
    });
    setOptions(next);
    setOptionsError(failed.length ? `Could not load: ${failed.join(", ")}.` : "");
    setOptionsLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadOptionsData());
  }, [loadOptionsData]);

  // Load only the strands that belong to the chosen curriculum subject.
  useEffect(() => {
    const key = values.curriculumSubjectId;
    if (!key) return;
    let active = true;
    loadOptions(strandPath, key)
      .then((items) => {
        if (active) setStrandList({ key, items, error: false });
      })
      .catch(() => {
        if (active) setStrandList({ key, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [values.curriculumSubjectId]);

  // Sub-strands belong to the chosen strand.
  useEffect(() => {
    const key = values.strandId;
    if (!key) return;
    let active = true;
    loadOptions(subStrandPath, key)
      .then((items) => {
        if (active) setSubStrandList({ key, items, error: false });
      })
      .catch(() => {
        if (active) setSubStrandList({ key, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [values.strandId]);

  // Indicators belong to content standards under the chosen sub-strand.
  useEffect(() => {
    const key = values.subStrandId;
    if (!key) return;
    let active = true;
    loadIndicators(key)
      .then((items) => {
        if (active) setIndicatorList({ key, items, error: false });
      })
      .catch(() => {
        if (active) setIndicatorList({ key, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [values.subStrandId]);

  function setValue<K extends keyof GenerationValues>(key: K, value: GenerationValues[K]) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "educationLevelId") next.classId = "";
      if (key === "subjectId") {
        next.curriculumSubjectId = "";
        next.strandId = "";
        next.subStrandId = "";
        next.curriculumIndicatorId = "";
      }
      if (key === "curriculumSubjectId") {
        next.strandId = "";
        next.subStrandId = "";
        next.curriculumIndicatorId = "";
      }
      if (key === "strandId") {
        next.subStrandId = "";
        next.curriculumIndicatorId = "";
      }
      if (key === "subStrandId") next.curriculumIndicatorId = "";
      return next;
    });
  }

  const strandState = strandList?.key === values.curriculumSubjectId ? strandList : null;
  const subStrandState = subStrandList?.key === values.strandId ? subStrandList : null;
  const indicatorState = indicatorList?.key === values.subStrandId ? indicatorList : null;
  const strands = strandState?.items ?? [];
  const subStrands = subStrandState?.items ?? [];
  const indicators = indicatorState?.items ?? [];
  const strandsLoading = Boolean(values.curriculumSubjectId) && !strandState;
  const subStrandsLoading = Boolean(values.strandId) && !subStrandState;
  const indicatorsLoading = Boolean(values.subStrandId) && !indicatorState;

  const classes = useMemo(
    () => options.classes.filter((item) => !values.educationLevelId || item.educationLevelId === values.educationLevelId),
    [options.classes, values.educationLevelId],
  );
  const curriculumSubjects = useMemo(
    () =>
      options.curriculumSubjects.filter(
        (item) =>
          (!values.subjectId || item.subjectId === values.subjectId) &&
          (!curriculumFilterId || item.curriculumId === curriculumFilterId),
      ),
    [curriculumFilterId, options.curriculumSubjects, values.subjectId],
  );
  const configured = Boolean(config?.configured);
  const validNumbers = values.difficulty >= 1 && values.difficulty <= 5 && values.durationMinutes >= 5 && values.durationMinutes <= 180;
  const complete = Boolean(
    values.educationLevelId &&
      values.classId &&
      values.ageGroupId &&
      values.subjectId &&
      values.curriculumSubjectId &&
      values.topic.trim() &&
      validNumbers,
  );
  const canSubmit = auth.ready && configured && complete && !busy && !optionsLoading;

  const strandHint = !values.curriculumSubjectId
    ? "Choose a curriculum subject first."
    : strandsLoading
      ? "Loading strands…"
      : strandState?.error
        ? "Could not load strands. Refresh to retry."
        : strands.length
          ? "Optional: leave blank to generate without a strand."
          : "No strands exist for this curriculum subject yet. Add them under Taxonomy → Strands, or generate without a strand.";
  const subStrandHint = !values.strandId
    ? "Choose a strand first."
    : subStrandsLoading
      ? "Loading sub-strands…"
      : subStrandState?.error
        ? "Could not load sub-strands. Refresh to retry."
        : subStrands.length
          ? "Optional: leave blank to generate without a sub-strand."
          : "No sub-strands exist for this strand yet.";
  const indicatorHint = !values.subStrandId
    ? "Choose a sub-strand first."
    : indicatorsLoading
      ? "Loading indicators…"
      : indicatorState?.error
        ? "Could not load indicators. Refresh to retry."
        : indicators.length
          ? "Optional: leave blank to generate without an indicator."
          : "No indicators exist for this sub-strand yet.";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setMessage(null);
    const result = await auth.post("/api/developer/ai/generate", {
      ...values,
      topic: values.topic.trim(),
      notes: values.notes.trim() || undefined,
      requestKey: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined,
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: messageFrom(result, "Unable to queue generation.") });
      return;
    }
    const job = result.job as { duplicate?: boolean } | undefined;
    setMessage({
      tone: "success",
      text: job?.duplicate
        ? "An identical request is already queued. The existing job is shown below."
        : "Generation queued. The job appears below and will update automatically.",
    });
    setValues((current) => ({ ...current, topic: "", notes: "" }));
    onGenerated();
  }

  return (
    <DeveloperCard
      title="Generate content"
      description="Queue a real AI generation job. Every result stays a draft until you review and publish it."
      icon={Sparkles}
    >
      {!configured && (
        <div className="mb-4">
          <Alert tone="error">
            Generation is disabled because the AI provider is not configured. Set
            GEMINI_API_KEY, GROQ_API_KEY or MAKENNA_AI_API_KEY (and AI_PROVIDER to choose
            one), then activate prompts before submitting.
          </Alert>
        </div>
      )}
      {optionsError && (
        <div className="mb-4">
          <Alert tone="error">{optionsError} Related selectors may be empty.</Alert>
        </div>
      )}
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Generation type *" htmlFor="ai-generation-type">
            <select
              id="ai-generation-type"
              value={values.type}
              onChange={(event) => setValue("type", event.target.value as GenerationType)}
              className={controlClass}
            >
              <option value="lesson">Lesson</option>
              <option value="quiz">Quiz</option>
              <option value="material">Material</option>
            </select>
          </Field>
          <SelectField
            id="ai-education-level"
            label="Education level"
            required
            value={values.educationLevelId}
            options={options.educationLevels}
            onChange={(value) => setValue("educationLevelId", value)}
          />
          <SelectField
            id="ai-class"
            label="Class"
            required
            value={values.classId}
            options={classes}
            onChange={(value) => setValue("classId", value)}
          />
          <SelectField
            id="ai-age-group"
            label="Age group"
            required
            value={values.ageGroupId}
            options={options.ageGroups}
            onChange={(value) => setValue("ageGroupId", value)}
          />
          <SelectField
            id="ai-subject"
            label="Subject"
            required
            value={values.subjectId}
            options={options.subjects}
            onChange={(value) => setValue("subjectId", value)}
          />
          <SelectField
            id="ai-curriculum-filter"
            label="Curriculum filter"
            value={curriculumFilterId}
            options={options.curriculum}
            onChange={setCurriculumFilterId}
            placeholder="All curricula"
          />
          <SelectField
            id="ai-curriculum-subject"
            label="Curriculum subject"
            required
            value={values.curriculumSubjectId}
            options={curriculumSubjects}
            onChange={(value) => setValue("curriculumSubjectId", value)}
            hint={
              values.subjectId && !curriculumSubjects.length && !optionsLoading
                ? "No curriculum subject exists for this subject. Add one under Taxonomy → Curriculum subjects."
                : undefined
            }
          />
          <SelectField
            id="ai-strand"
            label="Strand"
            value={values.strandId}
            options={strands}
            onChange={(value) => setValue("strandId", value)}
            loading={strandsLoading}
            hint={strandHint}
          />
          <SelectField
            id="ai-sub-strand"
            label="Sub-strand"
            value={values.subStrandId}
            options={subStrands}
            onChange={(value) => setValue("subStrandId", value)}
            loading={subStrandsLoading}
            hint={subStrandHint}
          />
          <SelectField
            id="ai-indicator"
            label="Curriculum indicator"
            value={values.curriculumIndicatorId}
            options={indicators}
            onChange={(value) => setValue("curriculumIndicatorId", value)}
            loading={indicatorsLoading}
            hint={indicatorHint}
          />
          <Field label="Difficulty (1–5) *" htmlFor="ai-difficulty">
            <select
              id="ai-difficulty"
              value={values.difficulty}
              onChange={(event) => setValue("difficulty", Number(event.target.value))}
              className={controlClass}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Duration (minutes) *" htmlFor="ai-duration">
            <input
              id="ai-duration"
              type="number"
              min={5}
              max={180}
              value={values.durationMinutes}
              onChange={(event) => setValue("durationMinutes", Number(event.target.value))}
              className={inputClass}
            />
          </Field>
          <Field label="Topic *" htmlFor="ai-topic">
            <input
              id="ai-topic"
              type="text"
              minLength={3}
              maxLength={200}
              value={values.topic}
              onChange={(event) => setValue("topic", event.target.value)}
              placeholder="e.g. Fractions in the local market"
              className={inputClass}
            />
          </Field>
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Notes (optional)" htmlFor="ai-notes" hint="Up to 1,000 characters of extra context for the model.">
              <textarea
                id="ai-notes"
                rows={3}
                maxLength={1000}
                value={values.notes}
                onChange={(event) => setValue("notes", event.target.value)}
                placeholder="Emphasise practical examples, avoid unfamiliar terminology…"
                className={inputClass}
              />
            </Field>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 pt-4">
          <p className="text-xs text-foreground/45">
            {optionsLoading
              ? "Loading form options…"
              : !auth.ready
                ? "Waiting for the security token. Refresh the page if it does not become ready."
                : !configured
                  ? "Provider not configured."
                  : !complete
                    ? "Complete all required fields to enable generation."
                    : "Ready to queue."}
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="size-4" aria-hidden /> {busy ? "Queuing…" : "Generate draft"}
          </button>
        </div>
      </form>
    </DeveloperCard>
  );
}
