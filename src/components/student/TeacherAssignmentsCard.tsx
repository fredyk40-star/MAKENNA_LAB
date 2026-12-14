import Link from "next/link";
import { BookOpen, ClipboardCheck, GraduationCap } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import { formatDate } from "@/lib/parent/format";
import type { ClassAssignment, StudentQuizAssignment } from "@/services/teacher";

/** How many assignments of each kind stay expanded before the rest fold away. */
const VISIBLE_ASSIGNMENTS = 4;

function isRecent(isoDate: string): boolean {
  const created = new Date(isoDate).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created < 7 * 24 * 60 * 60 * 1000;
}

function LessonAssignmentRow({ assignment }: { assignment: ClassAssignment }) {
  const pending = assignment.learnerStatus !== "completed";
  const isNew = pending && (assignment.learnerStatus === "not_started" || isRecent(assignment.createdAt));
  return (
    <li>
      <Link
        href={`/student/lessons/${assignment.lessonId}`}
        className={`flex items-center gap-3 rounded-xl border p-3 transition hover:bg-surface ${
          isNew ? "border-rose-400/35 bg-rose-500/10" : "border-foreground/10 bg-card"
        }`}
      >
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${isNew ? "bg-rose-400/15 text-rose-600" : "bg-sky-400/15 text-sky-600"}`}>
          <BookOpen className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-foreground">{assignment.lessonTitle}</p>
            {isNew && (
              <span className="shrink-0 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-400/30">
                New
              </span>
            )}
          </div>
          <p className="text-xs text-foreground/45">
            {assignment.note ? `${assignment.note} · ` : ""}
            {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"} ·{" "}
            {assignment.learnerStatus === "completed"
              ? "Completed"
              : assignment.learnerStatus === "in_progress"
                ? `${assignment.learnerProgressPercent ?? 0}% complete`
                : "Not started"}
          </p>
        </div>
        {pending && !isNew && (
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-amber-600">To do</span>
        )}
      </Link>
    </li>
  );
}

function QuizAssignmentRow({ assignment }: { assignment: StudentQuizAssignment }) {
  const pending = assignment.status !== "completed";
  const isNew = pending && (assignment.status === "not_started" || isRecent(assignment.createdAt));
  return (
    <li>
      <Link
        href={`/student/quizzes/${assignment.quizId}`}
        className={`flex items-center gap-3 rounded-xl border p-3 transition hover:bg-surface ${
          isNew ? "border-rose-400/35 bg-rose-500/10" : "border-foreground/10 bg-card"
        }`}
      >
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${isNew ? "bg-rose-400/15 text-rose-600" : "bg-violet-400/15 text-violet-300"}`}>
          <ClipboardCheck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-foreground">{assignment.quizTitle}</p>
            {isNew && (
              <span className="shrink-0 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-400/30">
                New
              </span>
            )}
          </div>
          <p className="text-xs text-foreground/45">
            Quiz · {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"} ·{" "}
            {assignment.status === "completed"
              ? `Completed (${assignment.score ?? 0}%)`
              : assignment.status === "in_progress"
                ? "In progress"
                : "Not started"}
          </p>
        </div>
        {pending && !isNew && (
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-amber-600">To do</span>
        )}
      </Link>
    </li>
  );
}

/** Read-only list of lessons and quizzes the learner's teacher has set. */
export function TeacherAssignmentsCard({
  assignments,
  quizAssignments = [],
}: {
  assignments: ClassAssignment[];
  quizAssignments?: StudentQuizAssignment[];
}) {
  if (assignments.length === 0 && quizAssignments.length === 0) return null;

  const lessonItems = [...assignments].sort((a, b) => {
    const aUrgent = a.learnerStatus !== "completed" ? 1 : 0;
    const bUrgent = b.learnerStatus !== "completed" ? 1 : 0;
    return bUrgent - aUrgent;
  });
  const quizItems = [...quizAssignments].sort((a, b) => {
    const aUrgent = a.status !== "completed" ? 1 : 0;
    const bUrgent = b.status !== "completed" ? 1 : 0;
    return bUrgent - aUrgent;
  });
  const pendingCount =
    lessonItems.filter((a) => a.learnerStatus !== "completed").length +
    quizItems.filter((a) => a.status !== "completed").length;

  return (
    <StudentCard
      title="From your teacher"
      description="Work set for your class. New assignments are marked so you can do them first."
      icon={GraduationCap}
      tone="sky"
      action={pendingCount > 0 ? (
        <span className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-600">
          <span className="size-2 rounded-full bg-rose-400 animate-pulse" aria-hidden />
          {pendingCount} to do
        </span>
      ) : undefined}
    >
      <ul className="space-y-2.5">
        {lessonItems.slice(0, VISIBLE_ASSIGNMENTS).map((assignment) => (
          <LessonAssignmentRow key={assignment.id} assignment={assignment} />
        ))}
      </ul>

      {lessonItems.length > VISIBLE_ASSIGNMENTS && (
        <details className="mt-2">
          <summary className="cursor-pointer select-none py-1 text-xs font-semibold text-foreground/60 hover:text-foreground">
            Show {lessonItems.length - VISIBLE_ASSIGNMENTS} more lesson assignment{lessonItems.length - VISIBLE_ASSIGNMENTS === 1 ? "" : "s"}
          </summary>
          <ul className="mt-2 space-y-2.5">
            {lessonItems.slice(VISIBLE_ASSIGNMENTS).map((assignment) => (
              <LessonAssignmentRow key={assignment.id} assignment={assignment} />
            ))}
          </ul>
        </details>
      )}

      {quizItems.length > 0 && (
        <>
          <ul className="mt-2.5 space-y-2.5">
            {quizItems.slice(0, VISIBLE_ASSIGNMENTS).map((assignment) => (
              <QuizAssignmentRow key={assignment.id} assignment={assignment} />
            ))}
          </ul>
          {quizItems.length > VISIBLE_ASSIGNMENTS && (
            <details className="mt-2">
              <summary className="cursor-pointer select-none py-1 text-xs font-semibold text-foreground/60 hover:text-foreground">
                Show {quizItems.length - VISIBLE_ASSIGNMENTS} more quiz assignment{quizItems.length - VISIBLE_ASSIGNMENTS === 1 ? "" : "s"}
              </summary>
              <ul className="mt-2 space-y-2.5">
                {quizItems.slice(VISIBLE_ASSIGNMENTS).map((assignment) => (
                  <QuizAssignmentRow key={assignment.id} assignment={assignment} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </StudentCard>
  );
}
