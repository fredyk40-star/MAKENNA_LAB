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
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject) => (
            <li key={subject.id}>
              <Link
                href={`/student/subjects/${subject.id}`}
                className={`group flex h-full flex-col rounded-2xl border border-foreground/10 bg-black/20 p-5 transition hover:-translate-y-0.5 hover:border-emerald-300/30 hover:bg-foreground/5 ${tone.buttonSize}`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-400/25 to-cyan-400/10 text-xl font-bold text-emerald-200">
                    {subject.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-foreground">{subject.name}</h3>
                      {subject.newContentCount > 0 && (
                        <span
                          aria-label={`${subject.newContentCount} new lessons or quizzes`}
                          className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200"
                        >
                          {subject.newContentCount} new
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-foreground/50">{subject.description}</p>
                  </div>
                </div>
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs text-foreground/45">
                    <span>{subject.completedLessons} of {subject.lessonCount} lessons</span>
                    <span className="font-semibold text-emerald-300">{subject.progressPercent}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-300" style={{ width: `${subject.progressPercent}%` }} />
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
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
