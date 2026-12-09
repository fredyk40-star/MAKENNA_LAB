"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ClipboardCheck, Plus, Trash2 } from "lucide-react";

import { Alert, Field, TextInput } from "@/components/auth/AuthFields";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { formatDate } from "@/lib/parent/format";
import type { AssignableLesson, AssignableQuiz, ClassAssignment, QuizAssignment } from "@/services/teacher";

export function TeacherClassPanel({
  classId,
  assignments,
  lessons,
  quizzes,
  quizAssignments,
}: {
  classId: string;
  assignments: ClassAssignment[];
  lessons: AssignableLesson[];
  quizzes: AssignableQuiz[];
  quizAssignments: QuizAssignment[];
}) {
  const router = useRouter();
  const { post, del, ready } = useAuthFetch();
  const [lessonId, setLessonId] = useState("");
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [quizId, setQuizId] = useState("");
  const [quizNote, setQuizNote] = useState("");
  const [quizDueAt, setQuizDueAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function assign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lessonId) {
      setMessage({ tone: "error", text: "Choose a lesson before assigning it to the class." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await post(`/api/teacher/classes/${classId}/assignments`, {
        lessonId,
        note: note || undefined,
        dueAt: dueAt || undefined,
      });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "Lesson assigned to the class." : (result.error?.message ?? "Could not assign the lesson."),
      });
      if (result.ok) {
        setLessonId("");
        setNote("");
        setDueAt("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function assignQuiz(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quizId) {
      setMessage({ tone: "error", text: "Choose a quiz before assigning it to the class." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await post(`/api/teacher/classes/${classId}/quiz-assignments`, {
        quizId,
        note: quizNote || undefined,
        dueAt: quizDueAt || undefined,
      });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "Quiz assigned to the class." : (result.error?.message ?? "Could not assign the quiz."),
      });
      if (result.ok) {
        setQuizId("");
        setQuizNote("");
        setQuizDueAt("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(assignmentId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await del(`/api/teacher/classes/${classId}/assignments/${assignmentId}`);
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "Assignment removed." : (result.error?.message ?? "Could not remove the assignment."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeQuiz(assignmentId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await del(`/api/teacher/classes/${classId}/quiz-assignments/${assignmentId}`);
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "Quiz assignment removed." : (result.error?.message ?? "Could not remove the quiz assignment."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div>
        <h3 className="text-sm font-semibold text-foreground">Class assignments</h3>
        {assignments.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No lessons assigned yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {assignments.map((assignment) => (
              <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-card-border bg-surface px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-foreground">{assignment.lessonTitle}</p>
                  <p className="text-xs text-muted-foreground">
                    {assignment.note ? `${assignment.note} · ` : ""}
                    {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(assignment.id)}
                  disabled={busy || !ready}
                  aria-label={`Remove ${assignment.lessonTitle}`}
                  className="rounded-full border border-rose-400/30 p-2 text-rose-600 transition hover:bg-rose-400/10 disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={assign} className="rounded-xl border border-card-border bg-surface p-4">
        <p className="text-sm font-semibold text-foreground">Set a lesson</p>
        <div className="mt-3 grid gap-3">
          <Field label="Published lesson" htmlFor={`assign-lesson-${classId}`}>
            <AdaptiveSelect
              id={`assign-lesson-${classId}`}
              label="Published lesson"
              value={lessonId}
              onChange={setLessonId}
              options={lessons.map((lesson) => ({ id: lesson.id, label: lesson.title }))}
              placeholder="Choose a lesson…"
              className="w-full rounded-xl border border-card-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/60"
              required
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Note (optional)" htmlFor={`assign-note-${classId}`}>
              <TextInput
                id={`assign-note-${classId}`}
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Read pages 4–5"
              />
            </Field>
            <Field label="Due date (optional)" htmlFor={`assign-due-${classId}`}>
              <div className="relative">
                <TextInput
                  id={`assign-due-${classId}`}
                  type="date"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              </div>
            </Field>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy || !ready || !lessonId}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden /> Assign lesson
        </button>
      </form>

      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ClipboardCheck className="size-4 text-sky-600" aria-hidden /> Quiz assignments
        </h3>
        {quizAssignments.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No quizzes assigned yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {quizAssignments.map((assignment) => (
              <li key={assignment.id} className="rounded-xl border border-card-border bg-surface px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">{assignment.quizTitle}</p>
                    <p className="text-xs text-muted-foreground">
                      {assignment.note ? `${assignment.note} · ` : ""}
                      {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"} ·{" "}
                      {assignment.submitted}/{assignment.total} submitted
                      {assignment.averageScore !== null ? ` · avg ${assignment.averageScore}%` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {assignment.overdue && (
                      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-600">
                        Overdue
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void removeQuiz(assignment.id)}
                      disabled={busy || !ready}
                      aria-label={`Remove ${assignment.quizTitle}`}
                      className="rounded-full border border-rose-400/30 p-2 text-rose-600 transition hover:bg-rose-400/10 disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>

                {assignment.learners.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-sky-600/80">
                      Who has submitted
                    </summary>
                    <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                      {assignment.learners.map((learner) => (
                        <li key={learner.childId} className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 text-xs text-foreground">
                          <span className="truncate">{learner.firstName}</span>
                          <span
                            className={
                              learner.status === "completed"
                                ? "text-emerald-600"
                                : learner.status === "in_progress"
                                  ? "text-sky-600"
                                  : "text-muted-foreground"
                            }
                          >
                            {learner.status === "completed"
                              ? `${learner.score ?? 0}%`
                              : learner.status === "in_progress"
                                ? "Started"
                                : "Not started"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={assignQuiz} className="rounded-xl border border-card-border bg-surface p-4">
        <p className="text-sm font-semibold text-foreground">Set a quiz</p>
        <div className="mt-3 grid gap-3">
          <Field label="Published quiz" htmlFor={`assign-quiz-${classId}`}>
            <AdaptiveSelect
              id={`assign-quiz-${classId}`}
              label="Published quiz"
              value={quizId}
              onChange={setQuizId}
              options={quizzes.map((quiz) => ({ id: quiz.id, label: quiz.title }))}
              placeholder="Choose a quiz…"
              className="w-full rounded-xl border border-card-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/60"
              required
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Note (optional)" htmlFor={`assign-quiz-note-${classId}`}>
              <TextInput
                id={`assign-quiz-note-${classId}`}
                value={quizNote}
                maxLength={200}
                onChange={(event) => setQuizNote(event.target.value)}
                placeholder="Complete before Friday"
              />
            </Field>
            <Field label="Due date (optional)" htmlFor={`assign-quiz-due-${classId}`}>
              <div className="relative">
                <TextInput
                  id={`assign-quiz-due-${classId}`}
                  type="date"
                  value={quizDueAt}
                  onChange={(event) => setQuizDueAt(event.target.value)}
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              </div>
            </Field>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy || !ready || !quizId}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-sky-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden /> Assign quiz
        </button>
      </form>
    </div>
  );
}
