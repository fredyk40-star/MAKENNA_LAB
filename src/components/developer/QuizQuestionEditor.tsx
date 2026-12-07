"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CopyPlus,
  ListChecks,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { DeveloperQuizQuestions } from "@/lib/developer/dto";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  changeQuestionType,
  draftFingerprint,
  emptyQuestion,
  fromDeveloperQuestions,
  hasAuthoredContent,
  moveQuestion,
  toUpdatePayload,
  totalMarks,
  type QuestionDraft,
  type QuestionOptionDraft,
  type QuestionType,
} from "@/lib/developer/quiz-editor";

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";

/** Structured editor for an existing quiz's questions, options and matches. */
export function QuizQuestionEditor({
  quizId,
  basePath = "/api/developer/quizzes",
  backHref = "/developer/quizzes",
  manageHrefBase = "/developer/quizzes",
}: {
  quizId: string;
  basePath?: string;
  backHref?: string;
  manageHrefBase?: string;
}) {
  const { put, post, ready, csrfError } = useAuthFetch();
  const router = useRouter();
  const [payload, setPayload] = useState<DeveloperQuizQuestions | null>(null);
  const [snapshot, setSnapshot] = useState<DeveloperQuizQuestions | null>(null);
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const apply = useCallback((next: DeveloperQuizQuestions) => {
    setPayload(next);
    setSnapshot(next);
    setQuestions(fromDeveloperQuestions(next.questions));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${basePath}/${encodeURIComponent(quizId)}/questions`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as DeveloperQuizQuestions & {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.quiz) {
        throw new Error(data.error?.message ?? "Unable to load this quiz.");
      }
      apply(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load this quiz.");
    } finally {
      setLoading(false);
    }
  }, [apply, basePath, quizId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const savedFingerprint = payload ? draftFingerprint(fromDeveloperQuestions(payload.questions)) : null;
  const dirty = savedFingerprint !== null && draftFingerprint(questions) !== savedFingerprint;
  const canEditNow = payload?.quiz.canEdit ?? false;

  useEffect(() => {
    if (!canEditNow || !dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [canEditNow, dirty]);

  function update(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((current) => current.map((question, position) => (position === index ? { ...question, ...patch } : question)));
  }

  function updateOption(questionIndex: number, optionIndex: number, patch: Partial<QuestionOptionDraft>) {
    setQuestions((current) =>
      current.map((question, position) =>
        position === questionIndex
          ? {
              ...question,
              options: question.options.map((option, index) => (index === optionIndex ? { ...option, ...patch } : option)),
            }
          : question,
      ),
    );
  }

  function markCorrect(questionIndex: number, optionIndex: number) {
    setQuestions((current) =>
      current.map((question, position) => {
        if (position !== questionIndex) return question;
        const multiAnswer = question.questionType === "fill_blank" || question.questionType === "short_answer";
        return {
          ...question,
          options: question.options.map((option, index) => ({
            ...option,
            isCorrect: multiAnswer ? (index === optionIndex ? !option.isCorrect : option.isCorrect) : index === optionIndex,
          })),
        };
      }),
    );
  }

  function addOption(questionIndex: number) {
    setQuestions((current) =>
      current.map((question, position) =>
        position === questionIndex && question.options.length < 10
          ? { ...question, options: [...question.options, { content: "", isCorrect: false }] }
          : question,
      ),
    );
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestions((current) =>
      current.map((question, position) => {
        if (position !== questionIndex) return question;
        const minimum = question.questionType === "mcq" || question.questionType === "true_false" ? 2 : 1;
        if (question.options.length <= minimum) return question;
        return { ...question, options: question.options.filter((_, index) => index !== optionIndex) };
      }),
    );
  }

  function updateMatch(questionIndex: number, matchIndex: number, patch: Partial<{ promptText: string; answerText: string }>) {
    setQuestions((current) =>
      current.map((question, position) =>
        position === questionIndex
          ? {
              ...question,
              matches: question.matches.map((match, index) => (index === matchIndex ? { ...match, ...patch } : match)),
            }
          : question,
      ),
    );
  }

  function addMatch(questionIndex: number) {
    setQuestions((current) =>
      current.map((question, position) =>
        position === questionIndex && question.matches.length < 10
          ? { ...question, matches: [...question.matches, { promptText: "", answerText: "" }] }
          : question,
      ),
    );
  }

  function removeMatch(questionIndex: number, matchIndex: number) {
    setQuestions((current) =>
      current.map((question, position) => {
        if (position !== questionIndex || question.matches.length <= 2) return question;
        return { ...question, matches: question.matches.filter((_, index) => index !== matchIndex) };
      }),
    );
  }

  function addQuestion() {
    setQuestions((current) => {
      const nextPosition = current.reduce((highest, question) => Math.max(highest, question.position), 0) + 1;
      return [...current, emptyQuestion(nextPosition)];
    });
  }

  function removeQuestion(index: number) {
    if (!window.confirm("Remove this question from the quiz?")) return;
    setQuestions((current) => current.filter((_, position) => position !== index));
  }

  function changeType(questionIndex: number, type: QuestionType) {
    const current = questions[questionIndex];
    const next = changeQuestionType(current, type);
    if (current.questionType !== type && hasAuthoredContent(current) && !window.confirm("Switch question type? Content you typed for the previous type will be cleared.")) {
      return;
    }
    setQuestions((currentQuestions) => currentQuestions.map((item, position) => (position === questionIndex ? next : item)));
  }

  function discardChanges() {
    if (!snapshot) return;
    setQuestions(fromDeveloperQuestions(snapshot.questions));
    setMessage("Unsaved changes discarded.");
  }

  async function duplicate() {
    setDuplicateBusy(true);
    setError(null);
    try {
      const result = await post(`${basePath}/${encodeURIComponent(quizId)}/duplicate`, {});
      if (!result.ok) {
        setError(result.error?.message ?? "This quiz could not be duplicated.");
        return;
      }
      const created = result as unknown as { quiz?: { id?: string } };
      if (created.quiz?.id) {
        router.push(`${manageHrefBase}/${created.quiz.id}/questions`);
        return;
      }
      setError("This quiz could not be duplicated.");
    } catch {
      setError("This quiz could not be duplicated. Check your connection and try again.");
    } finally {
      setDuplicateBusy(false);
    }
  }

  async function save() {
    if (!payload?.quiz.canEdit || busy || !ready) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const result = await put(
      `${basePath}/${encodeURIComponent(quizId)}/questions`,
      toUpdatePayload(questions),
    );
    setBusy(false);
    if (!result.ok) {
      const fieldErrors = result.error?.fields ?? {};
      const details = Object.entries(fieldErrors)
        .slice(0, 4)
        .map(([field, fieldMessage]) => `${field}: ${fieldMessage}`)
        .join(" · ");
      setError(
        details
          ? `${result.error?.message ?? "The questions could not be saved."} ${details}`
          : (result.error?.message ?? "The questions could not be saved."),
      );
      return;
    }
    const updated = result as unknown as Partial<DeveloperQuizQuestions>;
    if (updated.quiz && updated.questions) {
      apply({ quiz: updated.quiz, questions: updated.questions });
    }
    setMessage("Questions saved. Student attempts will use the updated set.");
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl border border-foreground/10 bg-foreground/5" />
        ))}
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="space-y-4">
        <Alert tone="error">{error ?? "This quiz could not be loaded."}</Alert>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm text-foreground/70 transition hover:text-foreground"
          >
            <RefreshCw className="size-4" aria-hidden /> Try again
          </button>
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 px-4 py-2 text-sm text-foreground/70 transition hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to quizzes
          </Link>
        </div>
      </div>
    );
  }

  const canEdit = payload.quiz.canEdit;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-foreground/10 bg-foreground/[0.04] p-4 sm:p-5">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => {
              if (dirty && !window.confirm("Discard unsaved question changes before leaving?")) return;
              router.push(backHref);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/50 transition hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Quizzes
          </button>
          <h2 className="mt-2 text-lg font-semibold text-foreground">{payload.quiz.title}</h2>
          <p className="mt-1 text-sm text-foreground/55">
            {payload.quiz.code} · {payload.quiz.assessmentMode.replaceAll("_", " ")} ·{" "}
            {payload.quiz.isPublished ? "Published" : "Unpublished"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1.5 text-foreground/70">
            {questions.length} question{questions.length === 1 ? "" : "s"}
          </span>
          <span className="rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1.5 text-foreground/70">
            {totalMarks(questions)} total marks
          </span>
          <span className="rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1.5 text-foreground/70">
            {payload.quiz.attempts} attempt{payload.quiz.attempts === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {!canEdit && (
        <Alert tone="error">
          This quiz already has recorded attempts, so its questions are locked.{" "}
          {backHref.startsWith("/developer") ? (
            <>You can <Link href="/developer/quizzes#quiz-attempt-reset" className="font-semibold underline">reset the quiz attempts</Link> to unlock editing, or duplicate the quiz into a corrected copy.</>
          ) : (
            <>Duplicate the quiz into a corrected copy, or ask an admin to reset its attempts.</>
          )}{" "}
          Existing attempts keep their original questions and answers until they are reset.
        </Alert>
      )}
      {!canEdit && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.04] p-4">
          <p className="text-sm text-foreground/60">
            This quiz already has recorded attempts, so its questions are locked. Reset its attempts to start
            fresh, or copy it into a new unpublished quiz and edit that instead.
          </p>
          <button
            type="button"
            onClick={() => void duplicate()}
            disabled={duplicateBusy || !ready}
            className="inline-flex items-center gap-2 rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            <CopyPlus className="size-4" aria-hidden /> {duplicateBusy ? "Duplicating…" : "Duplicate as new quiz"}
          </button>
        </div>
      )}

      {csrfError && <DeveloperCsrfNotice csrfError={csrfError} />}
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <fieldset disabled={!canEdit || busy} className="m-0 min-w-0 space-y-4 border-0 p-0">
        {questions.map((question, questionIndex) => {
          const isChoice = question.questionType === "mcq" || question.questionType === "true_false";
          const isMatching = question.questionType === "matching";
          const multiAnswer = question.questionType === "fill_blank" || question.questionType === "short_answer";

          return (
            <article key={questionIndex} className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                  <ListChecks className="size-3.5" aria-hidden /> Question {questionIndex + 1}
                </span>

                <div className="ml-auto flex flex-wrap items-end gap-2">
                  <p className="text-sm font-medium text-foreground/80">Position {question.position}</p>
                  <label className="block">
                    <span className={labelClass}>Type</span>
                    <select
                      className={`mt-1 ${inputClass}`}
                      value={question.questionType}
                      onChange={(event) => changeType(questionIndex, event.target.value as QuestionType)}
                    >
                      {QUESTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {QUESTION_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelClass}>Marks</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className={`mt-1 w-20 ${inputClass}`}
                      value={question.marks}
                      onChange={(event) =>
                        update(questionIndex, { marks: Number(event.target.value) || question.marks })
                      }
                    />
                  </label>
                  <div className="flex gap-1 pb-0.5">
                    <button
                      type="button"
                      onClick={() => setQuestions((current) => moveQuestion(current, questionIndex, -1))}
                      disabled={questionIndex === 0}
                      aria-label="Move question up"
                      className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-30"
                    >
                      <ArrowUp className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestions((current) => moveQuestion(current, questionIndex, 1))}
                      disabled={questionIndex === questions.length - 1}
                      aria-label="Move question down"
                      className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-30"
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuestion(questionIndex)}
                      aria-label="Remove question"
                      className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-rose-400/40 hover:text-rose-200"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>

              <label className="mt-4 block">
                <span className={labelClass}>Prompt</span>
                <textarea
                  className={`mt-1.5 min-h-20 ${inputClass}`}
                  value={question.prompt}
                  onChange={(event) => update(questionIndex, { prompt: event.target.value })}
                  placeholder="What should the student answer?"
                />
              </label>

              <label className="mt-3 block">
                <span className={labelClass}>Explanation (optional)</span>
                <input
                  className={`mt-1.5 ${inputClass}`}
                  value={question.explanation}
                  onChange={(event) => update(questionIndex, { explanation: event.target.value })}
                  placeholder="Shown after submission to explain the answer."
                />
              </label>

              {isMatching ? (
                <section className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground/80">Matching pairs</h3>
                      <p className="mt-0.5 text-xs text-foreground/45">
                        At least two pairs, with a unique prompt on the left and its answer on the right.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addMatch(questionIndex)}
                      disabled={question.matches.length >= 10}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-1.5 text-xs text-foreground/70 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-40"
                    >
                      <Plus className="size-3.5" aria-hidden /> Add pair
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {question.matches.map((match, matchIndex) => (
                      <div key={matchIndex} className="flex flex-wrap items-center gap-2">
                        <input
                          className={`${inputClass} min-w-0 flex-1`}
                          value={match.promptText}
                          onChange={(event) => updateMatch(questionIndex, matchIndex, { promptText: event.target.value })}
                          placeholder={`Prompt ${matchIndex + 1}`}
                        />
                        <span className="text-foreground/35" aria-hidden>
                          →
                        </span>
                        <input
                          className={`${inputClass} min-w-0 flex-1`}
                          value={match.answerText}
                          onChange={(event) => updateMatch(questionIndex, matchIndex, { answerText: event.target.value })}
                          placeholder={`Answer ${matchIndex + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeMatch(questionIndex, matchIndex)}
                          disabled={question.matches.length <= 2}
                          aria-label="Remove matching pair"
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-30"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <section className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground/80">
                        {multiAnswer ? "Accepted answers" : "Answer options"}
                      </h3>
                      <p className="mt-0.5 text-xs text-foreground/45">
                        {isChoice
                          ? "Exactly one option must be marked correct."
                          : "Tick every answer the server should accept; matching ignores case and spacing."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addOption(questionIndex)}
                      disabled={question.options.length >= 10}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-1.5 text-xs text-foreground/70 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-40"
                    >
                      <Plus className="size-3.5" aria-hidden /> Add option
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex items-center gap-2">
                        <label className="flex size-9 shrink-0 items-center justify-center" title="Mark as correct">
                          <span className="sr-only">Mark option {optionIndex + 1} correct</span>
                          <input
                            type={isChoice ? "radio" : "checkbox"}
                            name={`correct-${questionIndex}`}
                            checked={option.isCorrect}
                            onChange={() => markCorrect(questionIndex, optionIndex)}
                            className="size-4 accent-emerald-400"
                          />
                        </label>
                        <input
                          className={`${inputClass} min-w-0 flex-1`}
                          value={option.content}
                          onChange={(event) => updateOption(questionIndex, optionIndex, { content: event.target.value })}
                          placeholder={`Option ${optionIndex + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeOption(questionIndex, optionIndex)}
                          disabled={question.options.length <= (isChoice ? 2 : 1)}
                          aria-label="Remove option"
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-30"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </article>
          );
        })}

        {questions.length === 0 && (
          <Alert tone="info">This quiz has no questions yet. Add the first one below, then save.</Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={addQuestion}
            disabled={questions.length >= 100}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-2.5 text-sm text-foreground/70 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden /> Add question
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!canEdit || busy || !ready || questions.length === 0 || !dirty}
            className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-2.5 text-sm font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
          >
            <Save className="size-4" aria-hidden /> {busy ? "Saving…" : "Save questions"}
          </button>
          {canEdit && dirty && !busy && (
            <button
              type="button"
              onClick={discardChanges}
              className="inline-flex items-center gap-2 rounded-full border border-foreground/20 px-6 py-2.5 text-sm font-semibold text-foreground/70 transition hover:bg-foreground/10"
            >
              Discard changes
            </button>
          )}
          {!busy && ready && canEdit && (
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground/40">
              <Check className="size-3.5" aria-hidden /> Server validation still applies when saving.
            </span>
          )}
          {canEdit && dirty && !busy && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
              Unsaved changes
            </span>
          )}
        </div>
      </fieldset>
    </div>
  );
}
