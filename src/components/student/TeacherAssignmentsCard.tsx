import Link from "next/link";
import { BookOpen, ClipboardCheck, GraduationCap } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import { formatDate } from "@/lib/parent/format";
import type { ClassAssignment, StudentQuizAssignment } from "@/services/teacher";

/** Read-only list of lessons and quizzes the learner's teacher has set. */
export function TeacherAssignmentsCard({
  assignments,
  quizAssignments = [],
}: {
  assignments: ClassAssignment[];
  quizAssignments?: StudentQuizAssignment[];
}) {
  if (assignments.length === 0 && quizAssignments.length === 0) return null;

  return (
    <StudentCard
      title="From your teacher"
      description="Work set for your class. Your parent links you to a class from your profile."
      icon={GraduationCap}
      tone="sky"
    >
      <ul className="space-y-3">
        {assignments.map((assignment) => (
          <li key={assignment.id}>
            <Link
              href={`/student/lessons/${assignment.lessonId}`}
              className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-white/5 p-3 transition hover:bg-white/10"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                <BookOpen className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{assignment.lessonTitle}</p>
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
            </Link>
          </li>
        ))}
      </ul>

      {quizAssignments.length > 0 && (
        <ul className="mt-3 space-y-3">
          {quizAssignments.map((assignment) => (
            <li key={assignment.id}>
              <Link
                href={`/student/quizzes/${assignment.quizId}`}
                className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-white/5 p-3 transition hover:bg-white/10"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-400/15 text-violet-300">
                  <ClipboardCheck className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{assignment.quizTitle}</p>
                  <p className="text-xs text-foreground/45">
                    Quiz · {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"} ·{" "}
                    {assignment.status === "completed"
                      ? `Completed (${assignment.score ?? 0}%)`
                      : assignment.status === "in_progress"
                        ? "In progress"
                        : "Not started"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </StudentCard>
  );
}
