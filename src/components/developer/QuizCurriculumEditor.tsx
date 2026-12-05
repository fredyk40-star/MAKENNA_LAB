"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { getJson, loadOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { ApiError, OptionRecord } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type QuizRecord = {
  id: string;
  title: string;
  topic: string | null;
  curriculumSubjectId: string;
  curriculumTopicId: string | null;
  curriculumTopicType: "strand" | "sub_strand" | "indicator" | null;
  strandId: string | null;
  subStrandId: string | null;
  indicatorId: string | null;
};

type TaxonomyOption = OptionRecord & { label: string };
type OptionsState = { key: string; items: TaxonomyOption[]; error: boolean };
type TopicSelection = { id: string; type: NonNullable<QuizRecord["curriculumTopicType"]>; label: string; name: string } | null;

const EMPTY_OPTIONS: TaxonomyOption[] = [];

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50 disabled:opacity-50";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-foreground/45";

function toOptions(items: OptionRecord[]): TaxonomyOption[] {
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
  loading = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: TaxonomyOption[];
  disabled?: boolean;
  loading?: boolean;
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
        placeholder={loading ? `Loading ${label.toLowerCase()}…` : `Select ${label.toLowerCase()}…`}
        className={inputClass}
        disabled={disabled}
      />
    </div>
  );
}

export function QuizCurriculumEditor({ quizId }: { quizId: string }) {
  const { patch, ready, csrfError } = useAuthFetch();
  const [quiz, setQuiz] = useState<QuizRecord | null>(null);
  const [curriculumSubjects, setCurriculumSubjects] = useState<TaxonomyOption[]>([]);
  const [curriculumSubjectId, setCurriculumSubjectId] = useState("");
  const [strandId, setStrandId] = useState("");
  const [subStrandId, setSubStrandId] = useState("");
  const [indicatorId, setIndicatorId] = useState("");
  const [strandState, setStrandState] = useState<OptionsState | null>(null);
  const [subStrandState, setSubStrandState] = useState<OptionsState | null>(null);
  const [indicatorState, setIndicatorState] = useState<OptionsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [quizResponse, subjectRows] = await Promise.all([
          getJson<{ quiz: QuizRecord; ok?: boolean; error?: ApiError }>(
            `/api/developer/quizzes/${encodeURIComponent(quizId)}/curriculum`,
          ),
          loadOptions("/api/developer/curriculum-subject-options"),
        ]);
        if (!active) return;
        const initialQuiz = quizResponse.quiz;
        setQuiz(initialQuiz);
        setCurriculumSubjects(toOptions(subjectRows));
        setCurriculumSubjectId(initialQuiz.curriculumSubjectId);
        setStrandId(initialQuiz.strandId ?? "");
        setSubStrandId(initialQuiz.subStrandId ?? "");
        setIndicatorId(initialQuiz.indicatorId ?? "");
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load quiz taxonomy.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [quizId]);

  useEffect(() => {
    if (!curriculumSubjectId) return;
    let active = true;
    loadOptions("/api/developer/strands", curriculumSubjectId)
      .then((items) => {
        if (active) setStrandState({ key: curriculumSubjectId, items: toOptions(items), error: false });
      })
      .catch(() => {
        if (active) setStrandState({ key: curriculumSubjectId, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [curriculumSubjectId]);

  useEffect(() => {
    if (!strandId) return;
    let active = true;
    loadOptions("/api/developer/subStrands", strandId)
      .then((items) => {
        if (active) setSubStrandState({ key: strandId, items: toOptions(items), error: false });
      })
      .catch(() => {
        if (active) setSubStrandState({ key: strandId, items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [strandId]);

  useEffect(() => {
    if (!subStrandId) return;
    let active = true;
    async function loadIndicators() {
      try {
        const standards = await loadOptions("/api/developer/contentStandards", subStrandId);
        const indicatorLists = await Promise.all(
          standards.map((standard) => loadOptions("/api/developer/curriculumIndicators", standard.id)),
        );
        if (active) setIndicatorState({ key: subStrandId, items: toOptions(indicatorLists.flat()), error: false });
      } catch {
        if (active) setIndicatorState({ key: subStrandId, items: [], error: true });
      }
    }
    void loadIndicators();
    return () => {
      active = false;
    };
  }, [subStrandId]);

  const currentStrandState = strandState?.key === curriculumSubjectId ? strandState : null;
  const currentSubStrandState = subStrandState?.key === strandId ? subStrandState : null;
  const currentIndicatorState = indicatorState?.key === subStrandId ? indicatorState : null;
  const strands = currentStrandState?.items ?? EMPTY_OPTIONS;
  const subStrands = currentSubStrandState?.items ?? EMPTY_OPTIONS;
  const indicators = currentIndicatorState?.items ?? EMPTY_OPTIONS;
  const strandsLoading = Boolean(curriculumSubjectId) && !currentStrandState;
  const subStrandsLoading = Boolean(strandId) && !currentSubStrandState;
  const indicatorsLoading = Boolean(subStrandId) && !currentIndicatorState;
  const selectedTopic = useMemo<TopicSelection>(() => {
    const indicator = indicators.find((item) => item.id === indicatorId);
    if (indicator) {
      return {
        id: indicator.id,
        type: "indicator",
        label: indicator.label,
        name: indicator.description?.trim() || indicator.code?.trim() || "Curriculum indicator",
      };
    }
    const subStrand = subStrands.find((item) => item.id === subStrandId);
    if (subStrand) {
      return {
        id: subStrand.id,
        type: "sub_strand",
        label: subStrand.label,
        name: subStrand.name?.trim() || subStrand.code?.trim() || subStrand.id,
      };
    }
    const strand = strands.find((item) => item.id === strandId);
    if (strand) {
      return {
        id: strand.id,
        type: "strand",
        label: strand.label,
        name: strand.name?.trim() || strand.code?.trim() || strand.id,
      };
    }
    return null;
  }, [indicatorId, indicators, strandId, strands, subStrandId, subStrands]);
  const taxonomyError = currentStrandState?.error || currentSubStrandState?.error || currentIndicatorState?.error;
  const topicReady =
    Boolean(selectedTopic) &&
    !strandsLoading &&
    !subStrandsLoading &&
    !indicatorsLoading &&
    !taxonomyError &&
    (subStrands.length === 0 || Boolean(subStrandId)) &&
    (indicators.length === 0 || Boolean(indicatorId));

  function changeSubject(value: string) {
    setCurriculumSubjectId(value);
    setStrandId("");
    setSubStrandId("");
    setIndicatorId("");
  }

  function changeStrand(value: string) {
    setStrandId(value);
    setSubStrandId("");
    setIndicatorId("");
  }

  function changeSubStrand(value: string) {
    setSubStrandId(value);
    setIndicatorId("");
  }

  async function save() {
    if (!quiz || !selectedTopic || !topicReady || !ready || saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    const result = await patch(`/api/developer/quizzes/${encodeURIComponent(quizId)}/curriculum`, {
      curriculumSubjectId,
      curriculumTopicId: selectedTopic.id,
      curriculumTopicType: selectedTopic.type,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error?.message ?? "Unable to save quiz taxonomy.");
      return;
    }
    setQuiz((current) => current
      ? {
          ...current,
          curriculumSubjectId,
          curriculumTopicId: selectedTopic.id,
          curriculumTopicType: selectedTopic.type,
          topic: selectedTopic.name,
        }
      : current);
    setSuccess("Quiz curriculum topic saved.");
  }

  if (loading) {
    return <p className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5 text-sm text-foreground/55">Loading quiz taxonomy…</p>;
  }

  return (
    <div className="space-y-5">
      <DeveloperCsrfNotice csrfError={csrfError} />
      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      {quiz && (
        <section className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <div>
            <h2 className="text-lg font-semibold">{quiz.title}</h2>
            <p className="mt-1 text-sm text-foreground/55">
              Current topic: {quiz.topic || "Not set"}
              {!quiz.curriculumTopicId && quiz.topic && " (legacy text-only topic)"}
            </p>
          </div>
          <SelectField
            label="Curriculum subject"
            value={curriculumSubjectId}
            onChange={changeSubject}
            options={curriculumSubjects}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Strand"
              value={strandId}
              onChange={changeStrand}
              options={strands}
              disabled={!curriculumSubjectId || strandsLoading || strands.length === 0}
              loading={strandsLoading}
            />
            <SelectField
              label="Sub-strand"
              value={subStrandId}
              onChange={changeSubStrand}
              options={subStrands}
              disabled={!strandId || subStrandsLoading || subStrands.length === 0}
              loading={subStrandsLoading}
            />
            <SelectField
              label="Curriculum indicator"
              value={indicatorId}
              onChange={setIndicatorId}
              options={indicators}
              disabled={!subStrandId || indicatorsLoading || indicators.length === 0}
              loading={indicatorsLoading}
            />
          </div>
          {taxonomyError && <Alert tone="error">Curriculum taxonomy options could not be loaded. Refresh and try again.</Alert>}
          {curriculumSubjectId && !strandsLoading && strands.length === 0 && !taxonomyError && (
            <Alert tone="error">This curriculum subject has no strands yet. Add them in Curriculum taxonomy before linking the quiz.</Alert>
          )}
          {topicReady && selectedTopic && (
            <p className="text-sm text-foreground/60">
              The selected topic is <span className="font-semibold text-foreground">{selectedTopic.label}</span>.
              The server will verify it belongs to this curriculum subject.
            </p>
          )}
          <p className="text-xs text-foreground/45">
            Taxonomy records are managed in{" "}
            <Link href="/developer/curriculum/taxonomy" className="font-semibold text-emerald-200 underline">
              Curriculum taxonomy
            </Link>
            .
          </p>
          <div className="flex justify-end">
            <button type="button" onClick={() => void save()} disabled={!topicReady || !ready || saving} className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40">
              {saving ? "Saving…" : "Save curriculum topic"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
