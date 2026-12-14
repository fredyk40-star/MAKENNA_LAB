import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import type { SubjectListItem } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

export function SubjectGrid({
  subjects,
  ageGroup,
}: {
  subjects: SubjectListItem[];
  ageGroup: AgeGroup;
}) {
  const tone = personalize(ageGroup);

  return (
    <StudentCard
      title="Choose your subject"
      description="Every subject has lessons and quizzes prepared for your age group."
      icon={BookOpen}
    >
      {subjects.length === 0 ? (
        <EmptyState icon={BookOpen}>
          There are no subjects available for your learning profile right now.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {subjects.map((subject) => (
            <li key={subject.id}>
              <Link
                href={`/student/subjects/${subject.id}`}
                className={`group flex h-full flex-col rounded-2xl border border-foreground/10 bg-surface p-4 transition hover:-translate-y-0.5 hover:border-emerald-300/30 hover:bg-foreground/5 sm:p-5 ${tone.buttonSize}`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-400/25 to-cyan-400/10 text-lg font-bold text-emerald-600 sm:size-12 sm:text-xl">
                    {subject.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground sm:text-base">{subject.name}</h3>
                      {subject.newContentCount > 0 && (
                        <span
                          aria-label={`${subject.newContentCount} new lessons or quizzes`}
                          className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-600"
                        >
                          {subject.newContentCount} new
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground/50">{subject.description}</p>
                  </div>
                </div>
                <div className="mt-3 sm:mt-5">
                  <div className="mb-1.5 flex justify-between text-xs text-foreground/45">
                    <span>{subject.completedLessons} of {subject.lessonCount} lessons</span>
                    <span className="font-semibold text-emerald-600">{subject.progressPercent}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10 sm:h-2">
                    <div className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-300" style={{ width: `${subject.progressPercent}%` }} />
                  </div>
                </div>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 sm:mt-4">
                  Open subject <ArrowRight className="size-3.5 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </StudentCard>
  );
}
