"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileUp, Plus, Wand2 } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { QUIZ_CSV_TEMPLATE, parseQuizCsv, type QuizCsvIssue } from "@/lib/developer/quiz-csv";

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";

const EXAMPLE_QUESTIONS = JSON.stringify(
  [
    {
      position: 1,
      prompt: "What is 6 + 3?",
      questionType: "mcq",
      explanation: "6 plus 3 equals 9.",
      marks: 1,
      options: [
        { content: "9", isCorrect: true },
        { content: "8", isCorrect: false },
      ],
      matches: [],
    },
    {
      position: 2,
      prompt: "A triangle has three sides.",
      questionType: "true_false",
      options: [
        { content: "True", isCorrect: true },
        { content: "False", isCorrect: false },
      ],
      matches: [],
    },
    {
      position: 3,
      prompt: "Water freezes at ___ degrees Celsius.",
      questionType: "fill_blank",
      options: [{ content: "0", isCorrect: true }],
      matches: [],
    },
    {
      position: 4,
      prompt: "Match the animal to its home.",
      questionType: "matching",
      options: [],
      matches: [
        { promptText: "Bird", answerText: "Nest" },
        { promptText: "Fish", answerText: "Water" },
      ],
    },
    {
      position: 5,
      prompt: "Why do plants need sunlight?",
      questionType: "short_answer",
      options: [{ content: "to make food through photosynthesis", isCorrect: true }],
      matches: [],
    },
  ],
  null,
  2,
);

/** Admin form for authoring multi-format assessments with server-side validation. */
export function QuizBuilder() {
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
  const [questions, setQuestions] = useState(EXAMPLE_QUESTIONS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string } | null>(null);
  const [subjectOptions, setSubjectOptions] = useState<Array<{ id: string; label: string }>>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [csvText, setCsvText] = useState("");
  const [csvIssues, setCsvIssues] = useState<{ errors: QuizCsvIssue[]; warnings: QuizCsvIssue[] } | null>(null);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const list = async (resource: string) => {
          const response = await fetch(`/api/developer/${resource}?page=1&pageSize=100`, {
            credentials: "include",
            cache: "no-store",
          });
          const body = (await response.json()) as { items?: Array<Record<string, unknown>> };
          return response.ok ? (body.items ?? []) : [];
        };
        const [curriculumSubjectsList, subjectsList, curriculaList] = await Promise.all([
          list("curriculumSubjects"),
          list("subjects"),
          list("curriculum"),
        ]);
        if (!active) return;
        const subjectNames = new Map(subjectsList.map((row) => [String(row.id), String(row.name)]));
        const curriculumNames = new Map(curriculaList.map((row) => [String(row.id), String(row.name)]));
        const options = curriculumSubjectsList.map((row) => {
          const subject = subjectNames.get(String(row.subjectId)) ?? "Subject";
          const curriculum = curriculumNames.get(String(row.curriculumId));
          return { id: String(row.id), label: curriculum ? `${subject} · ${curriculum}` : subject };
        });
        setSubjectOptions(options);
        if (options.length) {
          setForm((current) =>
            current.curriculumSubjectId ? current : { ...current, curriculumSubjectId: options[0]!.id },
          );
        }
      } finally {
        if (active) setSubjectsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  function set(key: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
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
    setCsvNotice(`${file.name} loaded. Select Convert to JSON to check it.`);
  }

  function convertCsv() {
    setCsvNotice(null);
    const result = parseQuizCsv(csvText);
    setCsvIssues({ errors: result.errors, warnings: result.warnings });
    if (result.errors.length > 0) return;
    if (result.questions.length === 0) {
      setCsvNotice("The CSV did not contain any question rows.");
      return;
    }
    if (
      questions.trim() !== EXAMPLE_QUESTIONS.trim() &&
      !window.confirm("Replace the current question JSON with the converted CSV?")
    ) {
      return;
    }
    setQuestions(JSON.stringify(result.questions, null, 2));
    setCsvNotice(
      `Converted ${result.questions.length} question${result.questions.length === 1 ? "" : "s"} into JSON. Review it below, then create the assessment.`,
    );
  }

  async function submit() {
    setBusy(true);
    setError(null);
    setCreated(null);
    try {
      let parsedQuestions: unknown;
      try {
        parsedQuestions = JSON.parse(questions);
      } catch {
        setError("Question JSON is not valid.");
        return;
      }
      const data = await post("/api/developer/quizzes/builder", {
        ...form,
        timeLimitSeconds: Number(form.timeLimitSeconds),
        passingScore: Number(form.passingScore),
        xpReward: Number(form.xpReward),
        difficulty: Number(form.difficulty),
        minAge: Number(form.minAge),
        maxAge: Number(form.maxAge),
        sortOrder: Number(form.sortOrder),
        maxAttempts: Number(form.maxAttempts),
        cooldownMinutes: Number(form.cooldownMinutes),
        questions: parsedQuestions,
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The assessment could not be created.");
        return;
      }
      setCreated(data.quiz as { id: string });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <label>
          <span className={labelClass}>Curriculum subject</span>
          {subjectOptions.length > 0 ? (
            <select
              className={`mt-1.5 ${inputClass}`}
              value={form.curriculumSubjectId}
              onChange={(event) => set("curriculumSubjectId", event.target.value)}
            >
              {subjectOptions.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          ) : (
            <input
              className={`mt-1.5 ${inputClass}`}
              value={form.curriculumSubjectId}
              onChange={(event) => set("curriculumSubjectId", event.target.value)}
              placeholder={subjectsLoading ? "Loading curriculum subjects…" : "Curriculum subject ID"}
              disabled={subjectsLoading}
            />
          )}
        </label>
        {([
          ["code", "Code (lowercase, hyphens)"],
          ["title", "Title"],
          ["topic", "Topic"],
          ["timeLimitSeconds", "Time limit (seconds)"],
          ["passingScore", "Passing score (%)"],
          ["xpReward", "XP reward"],
          ["difficulty", "Difficulty"],
          ["minAge", "Minimum age"],
          ["maxAge", "Maximum age"],
          ["sortOrder", "Sort order"],
          ["maxAttempts", "Maximum attempts (0 = unlimited)"],
          ["cooldownMinutes", "Cooldown (minutes)"],
        ] as Array<[keyof typeof form, string]>).map(([key, label]) => (
          <label key={key} className={key === "code" || key === "title" || key === "topic" ? "sm:col-span-2 xl:col-span-1" : ""}>
            <span className={labelClass}>{label}</span>
            <input
              className={`mt-1.5 ${inputClass}`}
              value={String(form[key])}
              onChange={(event) => set(key, event.target.value)}
            />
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

      <section className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground/85">Import questions from CSV</h3>
            <p className="mt-1 text-xs leading-relaxed text-foreground/45">
              Convert a spreadsheet into the JSON array below. Parsing happens in your browser and the server still validates every question.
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
            }}
            placeholder={QUIZ_CSV_TEMPLATE}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={convertCsv}
            disabled={!csvText.trim()}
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

      <label className="block">
        <span className={labelClass}>Questions (JSON array)</span>
        <p className="mt-1 text-xs text-foreground/40">
          Supported types: mcq, true_false, fill_blank, matching, short_answer. Exactly one correct option is required for choice questions.
        </p>
        <textarea
          className={`mt-2 min-h-96 font-mono text-xs ${inputClass}`}
          spellCheck={false}
          value={questions}
          onChange={(event) => setQuestions(event.target.value)}
        />
      </label>

      {error && <Alert tone="error">{error}</Alert>}
      {created && (
        <Alert tone="success">
          Assessment created with ID {created.id}.{" "}
          <Link href={`/developer/quizzes/${encodeURIComponent(created.id)}/questions`} className="font-semibold underline">
            Edit its questions
          </Link>{" "}
          or{" "}
          <Link href="/developer/quizzes" className="font-semibold underline">
            view quizzes
          </Link>
          .
        </Alert>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={busy || !ready}
        className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden /> {busy ? "Creating…" : "Create assessment"}
      </button>
    </div>
  );
}
