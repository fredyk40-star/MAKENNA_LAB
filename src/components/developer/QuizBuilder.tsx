"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Download, FileUp, Plus, Wand2 } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { AdaptiveSelect, SearchableMultiSelect } from "@/components/developer/SearchableSelect";
import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import {
  QUIZ_CSV_TEMPLATE,
  parseQuizCsv,
  quizAiPromptForContext,
  validateQuizDraftJson,
  type QuizCsvIssue,
  type QuizDraftValidation,
  type QuizCsvQuestionType,
} from "@/lib/developer/quiz-csv";
import {
  QUIZ_BUILDER_NUMBER_FIELDS,
  parseQuizBuilderNumbers,
} from "@/lib/developer/quiz-builder-form";

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";
const defaultStrandResource = "/api/developer/strands";
const defaultSubStrandResource = "/api/developer/subStrands";
const defaultContentStandardResource = "/api/developer/contentStandards";
const defaultIndicatorResource = "/api/developer/curriculumIndicators";
const questionTypeOptions: Array<{ value: QuizCsvQuestionType; label: string }> = [
  { value: "mcq", label: "Multiple choice (MCQ)" },
  { value: "fill_blank", label: "Fill-in-the-blank" },
  { value: "short_answer", label: "Short answer" },
  { value: "true_false", label: "True / False" },
  { value: "matching", label: "Matching (optional)" },
];

type TaxonomyOption = OptionRecord & {
  curriculumSubjectId?: string | null;
  strandId?: string | null;
  subStrandId?: string | null;
  contentStandardId?: string | null;
};

type SelectedTopic = {
  id: string;
  type: "strand" | "sub_strand" | "indicator";
  value: string;
  label: string;
  code?: string | null;
};
type TaxonomyOptionState = { key: string; items: TaxonomyOption[]; error: boolean };

async function loadIndicators(subStrandId: string, contentStandardsEndpoint: string, indicatorsEndpoint: string): Promise<TaxonomyOption[]> {
  const standards = await loadDeveloperOptions(contentStandardsEndpoint, subStrandId);
  const results = await Promise.all(
    standards.map((standard) => loadDeveloperOptions(indicatorsEndpoint, standard.id)),
  );
  return results.flat();
}

function topicValue(option: TaxonomyOption, type: SelectedTopic["type"]): string {
  if (type === "indicator") {
    return (option.description?.trim() || option.code?.trim() || "Curriculum indicator").slice(0, 120);
  }
  return (option.name?.trim() || option.code?.trim() || option.id).slice(0, 120);
}

function topicOptionLabel(option: TaxonomyOption): string {
  const label = optionLabel(option);
  return option.code ? `${option.code} · ${label}` : label;
}

function codePattern(subjectCode: string, topic: SelectedTopic): string {
  return `${subjectCode}-${topic.code || topic.value}-quiz`
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 55);
}

function formatFieldPath(path: string): string {
  return path
    .split(".")
    .map((part) =>
      /^\d+$/.test(part)
        ? `Question ${Number(part) + 1}`
        : part.replace(/([A-Z])/g, " $1").replace(/^./, (character) => character.toUpperCase()),
    )
    .join(" · ");
}

/** Admin form for authoring multi-format assessments with server-side validation. */
export function QuizBuilder({
  builderApi = "/api/developer/quizzes/builder",
  suggestCodeApi = "/api/developer/quizzes/suggest-code",
  questionsHrefBase = "/developer/quizzes",
  listHref = "/developer/quizzes",
  curriculumSubjectsEndpoint = "/api/developer/curriculumSubjects",
  subjectsEndpoint = "/api/developer/subjects",
  curriculaEndpoint = "/api/developer/curriculum",
  classesEndpoint = "/api/developer/classes",
  strandsEndpoint = defaultStrandResource,
  subStrandsEndpoint = defaultSubStrandResource,
  contentStandardsEndpoint = defaultContentStandardResource,
  indicatorsEndpoint = defaultIndicatorResource,
}: {
  builderApi?: string;
  suggestCodeApi?: string;
  questionsHrefBase?: string;
  listHref?: string;
  curriculumSubjectsEndpoint?: string;
  subjectsEndpoint?: string;
  curriculaEndpoint?: string;
  classesEndpoint?: string;
  strandsEndpoint?: string;
  subStrandsEndpoint?: string;
  contentStandardsEndpoint?: string;
  indicatorsEndpoint?: string;
} = {}) {
  const { post, ready } = useAuthFetch();
  const [form, setForm] = useState({
    curriculumSubjectId: "",
    code: "",
    title: "",
    description: "",
    topic: "",
    assessmentMode: "quiz",
    timeLimitSeconds: "300",
    passingScore: "60",
    xpReward: "30",
    difficulty: "1",
    minAge: "5",
    maxAge: "15",
    sortOrder: "0",
    shuffleQuestions: false,
    shuffleOptions: false,
    maxAttempts: "0",
    cooldownMinutes: "0",
    isPublished: true,
  });
  const [questions, setQuestions] = useState("");
  const [questionInstructions, setQuestionInstructions] = useState("");
  const [questionCount, setQuestionCount] = useState("10");
  const [questionTypes, setQuestionTypes] = useState<QuizCsvQuestionType[]>([
    "mcq",
    "fill_blank",
    "short_answer",
    "true_false",
  ]);
  const [promptNotice, setPromptNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [jsonValidation, setJsonValidation] = useState<{
    source: string;
    result: QuizDraftValidation;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string } | null>(null);
  const [classIds, setClassIds] = useState<string[]>([]);
  const [classes, setClasses] = useState<OptionRecord[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<
    Array<{ id: string; label: string; name: string; code: string }>
  >([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);
  const [strandList, setStrandList] = useState<TaxonomyOptionState | null>(null);
  const [subStrandList, setSubStrandList] = useState<TaxonomyOptionState | null>(null);
  const [indicatorList, setIndicatorList] = useState<TaxonomyOptionState | null>(null);
  const [strandId, setStrandId] = useState("");
  const [subStrandId, setSubStrandId] = useState("");
  const [indicatorId, setIndicatorId] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reviewedQuestionsMatch, setReviewedQuestionsMatch] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvIssues, setCsvIssues] = useState<{ errors: QuizCsvIssue[]; warnings: QuizCsvIssue[] } | null>(null);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const [curriculumSubjectsList, subjectsList, curriculaList, classRows] = await Promise.all([
          loadDeveloperOptions(curriculumSubjectsEndpoint),
          loadDeveloperOptions(subjectsEndpoint),
          loadDeveloperOptions(curriculaEndpoint),
          loadDeveloperOptions(classesEndpoint),
        ]);
        if (!active) return;
        setClasses(classRows);
        const subjectRows = new Map(subjectsList.map((row) => [row.id, row]));
        const curriculumNames = new Map(curriculaList.map((row) => [row.id, optionLabel(row)]));
        const options = curriculumSubjectsList.flatMap((row) => {
          const subject = subjectRows.get(row.subjectId ?? "");
          if (!subject || subject.isActive === false) return [];
          const curriculum = curriculumNames.get(row.curriculumId ?? "");
          const name = optionLabel(subject);
          const code = subject.code?.trim() || name;
          return [{
            id: row.id,
            name,
            code,
            label: curriculum ? `${name} · ${curriculum}` : name,
          }];
        });
        setSubjectOptions(options);
        setSubjectsError(options.length ? null : "No active curriculum subjects are available. Add one in Curriculum taxonomy first.");
      } catch {
        if (active) setSubjectsError("Curriculum subjects could not be loaded. Refresh and try again.");
      } finally {
        if (active) setSubjectsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, [curriculumSubjectsEndpoint, subjectsEndpoint, curriculaEndpoint, classesEndpoint]);

  const selectedSubject = useMemo(
    () => subjectOptions.find((option) => option.id === form.curriculumSubjectId) ?? null,
    [form.curriculumSubjectId, subjectOptions],
  );
  const strandState = strandList?.key === form.curriculumSubjectId ? strandList : null;
  const subStrandState = subStrandList?.key === strandId ? subStrandList : null;
  const indicatorState = indicatorList?.key === subStrandId ? indicatorList : null;
  const strands = strandState?.items ?? [];
  const subStrands = subStrandState?.items ?? [];
  const indicators = indicatorState?.items ?? [];
  const strandsLoading = Boolean(form.curriculumSubjectId) && !strandState;
  const subStrandsLoading = Boolean(strandId) && !subStrandState;
  const indicatorsLoading = Boolean(subStrandId) && !indicatorState;
  const taxonomyLoading = strandsLoading || subStrandsLoading || indicatorsLoading;
  const taxonomyError = strandState?.error
    ? "Curriculum strands could not be loaded. Refresh and try again."
    : subStrandState?.error
      ? "Curriculum topics could not be loaded. Refresh and try again."
      : indicatorState?.error
        ? "Curriculum indicators could not be loaded. Refresh and try again."
        : null;
  const selectedIndicator = indicators.find((option) => option.id === indicatorId);
  const selectedSubStrand = subStrands.find((option) => option.id === subStrandId);
  const selectedStrand = strands.find((option) => option.id === strandId);
  const selectedTopic = useMemo<SelectedTopic | null>(() => {
    if (selectedIndicator) {
      return {
        id: selectedIndicator.id,
        type: "indicator",
        value: topicValue(selectedIndicator, "indicator"),
        label: topicOptionLabel(selectedIndicator),
        code: selectedIndicator.code,
      };
    }
    if (selectedSubStrand) {
      return {
        id: selectedSubStrand.id,
        type: "sub_strand",
        value: topicValue(selectedSubStrand, "sub_strand"),
        label: topicOptionLabel(selectedSubStrand),
        code: selectedSubStrand.code,
      };
    }
    if (selectedStrand) {
      return {
        id: selectedStrand.id,
        type: "strand",
        value: topicValue(selectedStrand, "strand"),
        label: topicOptionLabel(selectedStrand),
        code: selectedStrand.code,
      };
    }
    return null;
  }, [selectedIndicator, selectedStrand, selectedSubStrand]);
  const topicReady =
    Boolean(selectedTopic) &&
    !taxonomyLoading &&
    !taxonomyError &&
    (indicators.length === 0 || Boolean(selectedIndicator)) &&
    (subStrands.length === 0 || Boolean(selectedSubStrand));

  useEffect(() => {
    const key = form.curriculumSubjectId;
    if (!key) return;
    let active = true;
    loadDeveloperOptions(strandsEndpoint, key)
      .then((items) => {
        if (active) setStrandList({ key, items, error: false });
      })
      .catch(() => {
        if (active) setStrandList({ key, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [form.curriculumSubjectId, strandsEndpoint]);

  useEffect(() => {
    if (!strandId) return;
    let active = true;
    loadDeveloperOptions(subStrandsEndpoint, strandId)
      .then((items) => {
        if (active) setSubStrandList({ key: strandId, items, error: false });
      })
      .catch(() => {
        if (active) setSubStrandList({ key: strandId, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [strandId, subStrandsEndpoint]);

  useEffect(() => {
    if (!subStrandId) return;
    let active = true;
    loadIndicators(subStrandId, contentStandardsEndpoint, indicatorsEndpoint)
      .then((items) => {
        if (active) setIndicatorList({ key: subStrandId, items, error: false });
      })
      .catch(() => {
        if (active) setIndicatorList({ key: subStrandId, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [subStrandId, contentStandardsEndpoint, indicatorsEndpoint]);

  useEffect(() => {
    if (!selectedSubject || !selectedTopic || !topicReady) return;
    let active = true;
    const params = new URLSearchParams({
      curriculumSubjectId: selectedSubject.id,
      pattern: codePattern(selectedSubject.code, selectedTopic),
    });
    fetch(`${suggestCodeApi}?${params}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        const data = (await response.json()) as { code?: string; error?: { message?: string } };
        if (!response.ok || !data.code) {
          throw new Error(data.error?.message ?? "A unique quiz code could not be generated.");
        }
        if (active) setForm((current) => ({ ...current, code: data.code ?? "" }));
      })
      .catch((error: unknown) => {
        if (active) {
          setCodeError(error instanceof Error ? error.message : "A unique quiz code could not be generated.");
        }
      });
    return () => {
      active = false;
    };
  }, [selectedSubject, selectedTopic, topicReady, suggestCodeApi]);

  function set(key: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "minAge" || key === "maxAge") setReviewedQuestionsMatch(false);
    if (typeof value === "string") {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[String(key)];
        return next;
      });
    }
  }

  function chooseCurriculumSubject(value: string) {
    setForm((current) => ({ ...current, curriculumSubjectId: value, code: "", title: "", topic: "" }));
    setStrandId("");
    setSubStrandId("");
    setIndicatorId("");
    setCodeError(null);
    setReviewedQuestionsMatch(false);
    setFieldErrors({});
  }

  function updateSuggestedTopic(option: TaxonomyOption | undefined, type: SelectedTopic["type"]) {
    const value = option ? topicValue(option, type) : "";
    setForm((current) => ({
      ...current,
      code: "",
      title: value && selectedSubject ? `${value} — ${selectedSubject.name}`.slice(0, 200) : "",
      topic: value,
    }));
    setCodeError(null);
  }

  function chooseStrand(value: string) {
    setStrandId(value);
    setSubStrandId("");
    setIndicatorId("");
    updateSuggestedTopic(strands.find((option) => option.id === value), "strand");
    setReviewedQuestionsMatch(false);
  }

  function chooseSubStrand(value: string) {
    setSubStrandId(value);
    setIndicatorId("");
    updateSuggestedTopic(subStrands.find((option) => option.id === value), "sub_strand");
    setReviewedQuestionsMatch(false);
  }

  function downloadTemplate() {
    const blob = new Blob([QUIZ_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quiz-questions-template.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadCsvFile(file: File | undefined) {
    if (!file) return;
    setCsvText(await file.text());
    setCsvIssues(null);
    setReviewedQuestionsMatch(false);
    setCsvNotice(`${file.name} loaded. Select Convert to JSON to check it.`);
  }

  function convertCsv() {
    setCsvNotice(null);
    if (!selectedSubject || !topicReady || !selectedTopic) {
      setCsvNotice("Choose a curriculum subject and its topic/indicator before converting questions.");
      return;
    }
    const result = parseQuizCsv(csvText);
    setCsvIssues({ errors: result.errors, warnings: result.warnings });
    if (result.errors.length > 0) return;
    if (result.questions.length === 0) {
      setCsvNotice("The CSV did not contain any question rows.");
      return;
    }
    if (questions.trim() && !window.confirm("Replace the current question JSON with the converted CSV?")) {
      return;
    }
    const convertedJson = JSON.stringify(result.questions, null, 2);
    setQuestions(convertedJson);
    setJsonValidation({
      source: convertedJson,
      result: validateQuizDraftJson(convertedJson),
    });
    setReviewedQuestionsMatch(false);
    setCsvNotice(
      `Converted ${result.questions.length} question${result.questions.length === 1 ? "" : "s"} into JSON. Review it below, then create the assessment.`,
    );
  }

  async function submit() {
    const numeric = parseQuizBuilderNumbers(form);
    if (!numeric.ok) {
      setFieldErrors(numeric.errors);
      setError("Fix the highlighted assessment settings before creating the assessment.");
      return;
    }
    if (!selectedSubject || !topicReady || !selectedTopic) {
      setError("Select a curriculum subject and the most specific available topic or indicator.");
      return;
    }
    const questionResult = validateQuizDraftJson(questions);
    setJsonValidation({ source: questions, result: questionResult });
    if (!questionResult.success) {
      setError("Fix the question JSON issues below before creating the assessment.");
      return;
    }
    if (!reviewedQuestionsMatch) {
      setError("Review the questions against the selected curriculum subject and topic before creating the assessment.");
      return;
    }
    setBusy(true);
    setError(null);
    setFieldErrors({});
    setCreated(null);
    try {
      const data = await post(builderApi, {
        ...form,
        ...numeric.values,
        curriculumTopicId: selectedTopic.id,
        curriculumTopicType: selectedTopic.type,
        topic: selectedTopic.value,
        classIds,
        questions: questionResult.questions,
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The assessment could not be created.");
        setFieldErrors(data.error?.fields ?? {});
        return;
      }
      setCreated(data.quiz as { id: string });
    } finally {
      setBusy(false);
    }
  }

  const prompt = selectedSubject && selectedTopic
    ? quizAiPromptForContext({
        subject: selectedSubject.label,
        topic: selectedTopic.value,
        minAge: form.minAge,
        maxAge: form.maxAge,
        questionCount: Number(questionCount) || 10,
        questionTypes,
        instructions: questionInstructions,
      })
    : quizAiPromptForContext({
        subject: selectedSubject?.label ?? "[select a curriculum subject]",
        topic: selectedTopic?.value ?? "[select a curriculum topic]",
        minAge: form.minAge,
        maxAge: form.maxAge,
        questionCount: Number(questionCount) || 10,
        questionTypes,
        instructions: questionInstructions,
      });
  const validQuestionCount =
    Number.isInteger(Number(questionCount)) &&
    Number(questionCount) >= 1 &&
    Number(questionCount) <= 100;
  const jsonValidationIsCurrent = jsonValidation?.source === questions;

  async function copyAiPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptNotice({
        tone: "success",
        text: "AI drafting prompt copied. Paste it into your AI tool, then paste its JSON response below.",
      });
    } catch {
      setPromptNotice({
        tone: "error",
        text: "Could not copy the prompt. Check browser clipboard permissions and try again.",
      });
    }
  }

  function checkQuestionJson() {
    setJsonValidation({ source: questions, result: validateQuizDraftJson(questions) });
  }

  const currentQuestionValidation = jsonValidationIsCurrent ? jsonValidation?.result : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <label>
          <span className={labelClass}>Curriculum subject *</span>
          <AdaptiveSelect
            id="quiz-builder-curriculum-subject"
            label="Curriculum subject"
            className={`mt-1.5 ${inputClass}`}
            value={form.curriculumSubjectId}
            onChange={chooseCurriculumSubject}
            options={subjectOptions.map((option) => ({ id: option.id, label: option.label }))}
            placeholder={subjectsLoading ? "Loading curriculum subjects…" : "Select a curriculum subject"}
            disabled={subjectsLoading || subjectOptions.length === 0}
            required
          />
          {subjectsError && (
            <span className="mt-1 block text-xs text-amber-600">
              {subjectsError}{" "}
              <Link href="/developer/curriculum/taxonomy" className="font-semibold underline">
                Open Curriculum taxonomy
              </Link>
            </span>
          )}
        </label>
        <label>
          <span className={labelClass}>Curriculum strand / topic *</span>
          <AdaptiveSelect
            id="quiz-builder-strand"
            label="Curriculum strand or topic"
            className={`mt-1.5 ${inputClass}`}
            value={strandId}
            onChange={chooseStrand}
            options={strands.map((option) => ({ id: option.id, label: topicOptionLabel(option) }))}
            placeholder={strandsLoading ? "Loading curriculum topics…" : strands.length ? "Select a strand" : "No topics available"}
            disabled={!form.curriculumSubjectId || strandsLoading || strands.length === 0}
            required
          />
          {form.curriculumSubjectId && !strandsLoading && strands.length === 0 && !taxonomyError && (
            <span className="mt-1 block text-xs text-amber-600">
              Add a strand for this curriculum subject before creating its quiz.
            </span>
          )}
        </label>
        <label>
          <span className={labelClass}>Sub-strand / topic</span>
          <AdaptiveSelect
            id="quiz-builder-sub-strand"
            label="Sub-strand or topic"
            className={`mt-1.5 ${inputClass}`}
            value={subStrandId}
            onChange={chooseSubStrand}
            options={subStrands.map((option) => ({ id: option.id, label: topicOptionLabel(option) }))}
            placeholder={subStrandsLoading ? "Loading sub-strands…" : subStrands.length ? "Select a more specific topic" : "No sub-strands available"}
            disabled={!strandId || subStrandsLoading || subStrands.length === 0}
          />
        </label>
        <label>
          <span className={labelClass}>Curriculum indicator</span>
          <AdaptiveSelect
            id="quiz-builder-indicator"
            label="Curriculum indicator"
            className={`mt-1.5 ${inputClass}`}
            value={indicatorId}
            onChange={(value) => {
              setIndicatorId(value);
              updateSuggestedTopic(indicators.find((option) => option.id === value), "indicator");
              setReviewedQuestionsMatch(false);
            }}
            options={indicators.map((option) => ({ id: option.id, label: topicOptionLabel(option) }))}
            placeholder={indicatorsLoading ? "Loading indicators…" : indicators.length ? "Select an indicator" : "No indicators available"}
            disabled={!subStrandId || indicatorsLoading || indicators.length === 0}
          />
        </label>
        <label>
          <span className={labelClass}>Generated code</span>
          <input
            className={`mt-1.5 ${inputClass}`}
            value={
              !form.code && selectedTopic && topicReady && !codeError
                ? "Generating a unique code…"
                : form.code
            }
            readOnly
            aria-describedby="quiz-code-help"
          />
          <span id="quiz-code-help" className="mt-1 block text-xs text-foreground/40">
            Generated from the selected subject and topic.
          </span>
          {codeError && <span className="mt-1 block text-xs text-rose-600">{codeError}</span>}
        </label>
        <label>
          <span className={labelClass}>Suggested title *</span>
          <input
            className={`mt-1.5 ${inputClass}`}
            value={form.title}
            onChange={(event) => set("title", event.target.value)}
            maxLength={200}
            required
          />
        </label>
        {QUIZ_BUILDER_NUMBER_FIELDS.map((field) => (
          <label key={field.name}>
            <span className={labelClass}>{field.label}</span>
            <input
              className={`mt-1.5 ${inputClass}`}
              type="number"
              inputMode={field.integer ? "numeric" : "decimal"}
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.allowBlank ? "No limit" : undefined}
              value={form[field.name]}
              aria-invalid={Boolean(fieldErrors[field.name])}
              onChange={(event) => set(field.name, event.target.value)}
            />
            {fieldErrors[field.name] ? (
              <span className="mt-1 block text-xs text-rose-600">{fieldErrors[field.name]}</span>
            ) : (
              <span className="mt-1 block text-xs text-foreground/40">{field.hint}</span>
            )}
          </label>
        ))}
        <label className="sm:col-span-2 xl:col-span-3">
          <span className={labelClass}>Description</span>
          <textarea className={`mt-1.5 ${inputClass}`} rows={2} value={form.description} onChange={(event) => set("description", event.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Assessment mode</span>
          <select
            className={`mt-1.5 ${inputClass}`}
            value={form.assessmentMode}
            onChange={(event) => set("assessmentMode", event.target.value)}
          >
            <option value="quiz">Quiz</option>
            <option value="practice">Practice test</option>
            <option value="topic_assessment">Topic assessment</option>
          </select>
        </label>
        {([
          ["shuffleQuestions", "Shuffle questions"],
          ["shuffleOptions", "Shuffle options"],
          ["isPublished", "Published"],
        ] as Array<[keyof typeof form, string]>).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 self-end pb-2.5 text-sm text-foreground/70">
            <input
              type="checkbox"
              checked={Boolean(form[key])}
              onChange={(event) => set(key, event.target.checked)}
              className="size-4 accent-emerald-400"
            />
            {label}
          </label>
        ))}
      </div>

      <div className="space-y-2 rounded-xl border border-foreground/10 p-4">
        <div>
          <span className={labelClass}>School classes (optional)</span>
          <p className="mt-1 text-xs text-foreground/45">
            Students must match a selected class and the quiz age range. Leave empty for age-based access.
          </p>
        </div>
        <SearchableMultiSelect
          id="quiz-builder-school-classes"
          label="School classes"
          values={classIds}
          onChange={setClassIds}
          options={classes.map((schoolClass) => ({ id: schoolClass.id, label: optionLabel(schoolClass) }))}
          placeholder="Select school classes"
        />
      </div>

      {taxonomyError && <Alert tone="error">{taxonomyError}</Alert>}
      {selectedSubject && selectedTopic && (
        <Alert tone="info">
          This assessment will be saved for <strong>{selectedSubject.label}</strong> ·{" "}
          <strong>{selectedTopic.value}</strong>. The selected curriculum topic is validated against that subject.
          Review the wording of every question too; the builder cannot reliably infer a question’s subject from its text.
        </Alert>
      )}
      {form.curriculumSubjectId && !strandsLoading && strands.length > 0 && !strandId && (
        <p className="text-sm text-amber-600">Choose a curriculum strand to load the topics and indicators for this subject.</p>
      )}

      <section className="space-y-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground/85">Draft questions with AI</h3>
          <p className="mt-1 text-xs leading-relaxed text-foreground/50">
            Add your own requirements or lesson notes. Copy the guide, ask your AI to return the required JSON array, then paste and validate it below.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={labelClass}>Number of questions for AI</span>
            <input
              type="number"
              min={1}
              max={100}
              step={1}
              required
              value={questionCount}
              onChange={(event) => {
                setQuestionCount(event.target.value);
                setPromptNotice(null);
              }}
              className={inputClass}
            />
            <span className="text-xs text-foreground/45">Choose 1–100 questions. The copied prompt will request exactly this number.</span>
          </label>
          <fieldset className="min-w-0 space-y-2">
            <legend className={labelClass}>Question types for AI</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {questionTypeOptions.map(({ value, label }) => (
                <label key={value} className="flex min-w-0 items-start gap-2 text-sm text-foreground/75">
                  <input
                    type="checkbox"
                    checked={questionTypes.includes(value)}
                    onChange={(event) => {
                      setQuestionTypes((current) =>
                        event.target.checked
                          ? [...current, value]
                          : current.filter((type) => type !== value),
                      );
                      setPromptNotice(null);
                    }}
                    className="mt-0.5 size-4 shrink-0 accent-emerald-400"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <span className="block text-xs text-foreground/45">Select one or more formats. Matching is an optional extra supported by the builder.</span>
          </fieldset>
        </div>
        {(!validQuestionCount || questionTypes.length === 0) && (
          <Alert tone="error">
            {questionTypes.length === 0
              ? "Select at least one question type before copying the AI prompt."
              : "Enter a whole number from 1 to 100 for the question count."}
          </Alert>
        )}
        <label className="block">
          <span className={labelClass}>Your request or source material for the AI</span>
          <textarea
            className={`mt-1.5 min-h-28 ${inputClass}`}
            value={questionInstructions}
            maxLength={4000}
            placeholder="Describe the learning goals, lesson notes, desired difficulty, and anything the AI should emphasize."
            onChange={(event) => {
              setQuestionInstructions(event.target.value);
              setPromptNotice(null);
            }}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyAiPrompt()}
            disabled={!selectedSubject || !selectedTopic || !topicReady || !validQuestionCount || questionTypes.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Copy className="size-3.5" aria-hidden /> Copy AI drafting prompt
          </button>
          {(!selectedSubject || !selectedTopic || !topicReady) && (
            <span className="text-xs text-foreground/45">Select a curriculum subject and topic to include them in the prompt.</span>
          )}
        </div>
        {promptNotice && <Alert tone={promptNotice.tone}>{promptNotice.text}</Alert>}
        <details className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3">
          <summary className="cursor-pointer text-xs font-semibold text-foreground/70">
            Preview the full prompt and accepted JSON rules
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground/60">
            {prompt}
          </pre>
        </details>
      </section>

      <section className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground/85">Import questions from CSV</h3>
            <p className="mt-1 text-xs leading-relaxed text-foreground/45">
              Convert a spreadsheet into the JSON array below. Parsing happens in your browser and the server still validates every question. The downloadable CSV template contains headers only.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ProgressMorphButton
              onClick={downloadTemplate}
              autoComplete
              label="Template"
              completeLabel="Template ready"
              icon={<Download className="size-3.5" aria-hidden />}
              className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 transition hover:bg-foreground/10"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 transition hover:bg-foreground/10">
              <FileUp className="size-3.5" aria-hidden /> Choose CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void loadCsvFile(file);
                }}
              />
            </label>
          </div>
        </div>

        <label className="mt-3 block">
          <span className="sr-only">CSV questions</span>
          <textarea
            className={`min-h-28 font-mono text-xs ${inputClass}`}
            spellCheck={false}
            value={csvText}
            onChange={(event) => {
              setCsvText(event.target.value);
              setCsvIssues(null);
              setCsvNotice(null);
              setReviewedQuestionsMatch(false);
            }}
            placeholder={QUIZ_CSV_TEMPLATE}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={convertCsv}
            disabled={!csvText.trim() || !selectedSubject || !topicReady}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
          >
            <Wand2 className="size-3.5" aria-hidden /> Convert to JSON
          </button>
          <span className="text-xs text-foreground/40">
            Columns: type, position, prompt, explanation, marks, options, correct, matches
          </span>
        </div>

        {csvNotice && (
          <div className="mt-3">
            <Alert tone="success">{csvNotice}</Alert>
          </div>
        )}

        {csvIssues && csvIssues.errors.length > 0 && (
          <div className="mt-3">
            <Alert tone="error">
              <p className="font-medium">Fix these CSV rows before converting:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {csvIssues.errors.slice(0, 8).map((issue, index) => (
                  <li key={`error-${issue.row}-${index}`}>
                    Row {issue.row}: {issue.message}
                  </li>
                ))}
              </ul>
              {csvIssues.errors.length > 8 && (
                <p className="mt-1">…and {csvIssues.errors.length - 8} more.</p>
              )}
            </Alert>
          </div>
        )}

        {csvIssues && csvIssues.warnings.length > 0 && (
          <div className="mt-3">
            <Alert tone="info">
              <ul className="list-disc space-y-1 pl-5">
                {csvIssues.warnings.slice(0, 5).map((issue, index) => (
                  <li key={`warning-${issue.row}-${index}`}>
                    Row {issue.row}: {issue.message}
                  </li>
                ))}
              </ul>
            </Alert>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className={labelClass}>Questions (JSON array)</h3>
            <p className="mt-1 text-xs leading-relaxed text-foreground/45">
              This field starts blank. Paste an AI-generated JSON array or enter your own questions; validation checks the same rules as the server.
            </p>
          </div>
          <button
            type="button"
            onClick={checkQuestionJson}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/75 transition hover:bg-foreground/10"
          >
            <Wand2 className="size-3.5" aria-hidden /> Validate JSON
          </button>
        </div>
        <textarea
          className={`min-h-96 w-full font-mono text-xs ${inputClass}`}
          spellCheck={false}
          value={questions}
          placeholder="Paste the AI-generated JSON array here."
          aria-label="Questions JSON array"
          onChange={(event) => {
            setQuestions(event.target.value);
            setJsonValidation(null);
            setReviewedQuestionsMatch(false);
          }}
        />
        {currentQuestionValidation?.success && (
          <Alert tone="success">
            JSON is valid. Found {currentQuestionValidation.questions.length} question
            {currentQuestionValidation.questions.length === 1 ? "" : "s"}. Review the questions and confirm below before creating the assessment.
          </Alert>
        )}
        {currentQuestionValidation && !currentQuestionValidation.success && (
          <Alert tone="error">
            <p className="font-medium">Fix these question JSON issues, then validate again:</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {currentQuestionValidation.errors.slice(0, 10).map((issue, index) => (
                <li key={`${issue.path}-${index}`}>
                  <strong>{formatFieldPath(issue.path)}:</strong> {issue.message}
                </li>
              ))}
            </ul>
            {currentQuestionValidation.errors.length > 10 && (
              <p className="mt-1">…and {currentQuestionValidation.errors.length - 10} more.</p>
            )}
          </Alert>
        )}
      </section>

      <label className="flex items-start gap-3 rounded-xl border border-foreground/10 bg-foreground/[0.03] p-4 text-sm text-foreground/75">
        <input
          type="checkbox"
          checked={reviewedQuestionsMatch}
          disabled={!selectedSubject || !topicReady}
          onChange={(event) => setReviewedQuestionsMatch(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-emerald-400"
        />
        <span>
          I reviewed these questions and confirmed they match{" "}
          <strong>{selectedSubject?.label ?? "the selected subject"}</strong>
          {selectedTopic ? <> · <strong>{selectedTopic.value}</strong></> : " and its selected curriculum topic"}.
          <span className="mt-1 block text-xs text-foreground/45">
            This confirmation resets when the questions or curriculum selection change.
          </span>
        </span>
      </label>

      {error && <Alert tone="error">{error}</Alert>}
      {Object.keys(fieldErrors).length > 0 && (
        <Alert tone="error">
          <ul className="list-disc space-y-1 pl-5">
            {Object.entries(fieldErrors).map(([field, message]) => (
              <li key={field}><strong>{formatFieldPath(field)}:</strong> {message}</li>
            ))}
          </ul>
        </Alert>
      )}
      {created && (
        <Alert tone="success">
          Assessment created with ID {created.id}.{" "}
          <Link href={`${questionsHrefBase}/${encodeURIComponent(created.id)}/questions`} className="font-semibold underline">
            Edit its questions
          </Link>{" "}
          or{" "}
          <Link href={listHref} className="font-semibold underline">
            view quizzes
          </Link>
          .
        </Alert>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={
          busy ||
          !ready ||
          !selectedSubject ||
          !topicReady ||
          !form.code ||
          !reviewedQuestionsMatch ||
          !jsonValidationIsCurrent ||
          !jsonValidation?.result.success
        }
        className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden /> {busy ? "Creating…" : "Create assessment"}
      </button>
    </div>
  );
}
