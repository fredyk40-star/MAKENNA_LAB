"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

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
          <Link href="/developer/quizzes" className="font-semibold underline">
            View quizzes
          </Link>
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
