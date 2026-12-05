"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { Alert, Field, TextInput } from "@/components/auth/AuthFields";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { formatDate } from "@/lib/parent/format";
import type { AssignableLesson, ClassAssignment } from "@/services/teacher";

export function TeacherClassPanel({
  classId,
  assignments,
  lessons,
}: {
  classId: string;
  assignments: ClassAssignment[];
  lessons: AssignableLesson[];
}) {
  const router = useRouter();
  const { post, del, ready } = useAuthFetch();
  const [lessonId, setLessonId] = useState("");
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState("");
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

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div>
        <h3 className="text-sm font-semibold text-white">Class assignments</h3>
        {assignments.length === 0 ? (
          <p className="mt-2 text-xs text-white/45">No lessons assigned yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {assignments.map((assignment) => (
              <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-white">{assignment.lessonTitle}</p>
                  <p className="text-xs text-white/40">
                    {assignment.note ? `${assignment.note} · ` : ""}
                    {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(assignment.id)}
                  disabled={busy || !ready}
                  aria-label={`Remove ${assignment.lessonTitle}`}
                  className="rounded-full border border-rose-400/30 p-2 text-rose-200 transition hover:bg-rose-400/10 disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={assign} className="rounded-xl border border-white/10 bg-black/20 p-4">
        <p className="text-sm font-semibold text-white">Set a lesson</p>
        <div className="mt-3 grid gap-3">
          <Field label="Published lesson" htmlFor={`assign-lesson-${classId}`}>
            <AdaptiveSelect
              id={`assign-lesson-${classId}`}
              label="Published lesson"
              value={lessonId}
              onChange={setLessonId}
              options={lessons.map((lesson) => ({ id: lesson.id, label: lesson.title }))}
              placeholder="Choose a lesson…"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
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
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-white/30" aria-hidden />
              </div>
            </Field>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy || !ready || !lessonId}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden /> Assign lesson
        </button>
      </form>
    </div>
  );
}
