import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { getContentCoverage } from "@/services/content-coverage";

export const metadata: Metadata = { title: "Content coverage | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

function Count({ lessons, quizzes }: { lessons: number; quizzes: number }) {
  if (lessons === 0 && quizzes === 0) {
    return <span className="text-amber-200/80">—</span>;
  }
  return (
    <span className="whitespace-nowrap text-foreground/80">
      <span className="font-semibold text-foreground">{lessons}</span>
      <span className="text-foreground/45"> lessons</span>
      <span className="mx-1 text-foreground/25">·</span>
      <span className="font-semibold text-foreground">{quizzes}</span>
      <span className="text-foreground/45"> quizzes</span>
    </span>
  );
}

export default async function ContentCoveragePage() {
  const coverage = await getContentCoverage();
  const zeroContent = coverage.subjects.filter(
    (subject) => subject.lessonCount + subject.quizCount === 0,
  );

  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Content coverage"
      description="Published lessons and quizzes for every subject, counted by the education levels their age ranges cover."
    >
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Published lessons", value: coverage.totals.lessons },
            { label: "Published quizzes", value: coverage.totals.quizzes },
            { label: "Subjects with content", value: coverage.totals.subjectsWithContent },
            { label: "Subjects with no content", value: coverage.totals.subjectsWithoutContent },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.label.includes("no content") && stat.value > 0 ? "text-amber-200" : "text-foreground"}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Coverage by subject and level</h2>
              <p className="mt-1 text-sm text-foreground/55">
                A dash means no published lesson or quiz age range overlaps that level. This report counts
                content, not availability — a subject can have content and still be switched off for a level.
              </p>
            </div>
            <p className="text-xs text-foreground/45">
              {coverage.levels.map((level) => `${level.name} (${level.minAge}–${level.maxAge})`).join(" · ")}
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-foreground/10 text-xs uppercase tracking-widest text-foreground/40">
                  <th scope="col" className="py-2 pr-4 font-semibold">Subject</th>
                  {coverage.levels.map((level) => (
                    <th key={level.id} scope="col" className="py-2 pr-4 font-semibold">
                      {level.name}
                    </th>
                  ))}
                  <th scope="col" className="py-2 pl-4 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {coverage.subjects.map((subject) => {
                  const empty = subject.lessonCount + subject.quizCount === 0;
                  return (
                    <tr
                      key={subject.id}
                      className={`border-b border-foreground/5 align-top ${empty ? "bg-amber-400/[0.03]" : ""}`}
                    >
                      <th scope="row" className="py-3 pr-4 font-medium text-foreground/90">
                        {subject.name}
                        <span className="mt-0.5 block text-xs font-normal text-foreground/35">{subject.code}</span>
                      </th>
                      {subject.cells.map((cell) => (
                        <td key={cell.levelId} className="py-3 pr-4 text-xs">
                          <Count lessons={cell.lessonCount} quizzes={cell.quizCount} />
                          {!cell.available && (
                            <span className="mt-1 block text-[11px] text-rose-200/75">switched off</span>
                          )}
                          {cell.available && cell.displayName && (
                            <span className="mt-1 block text-[11px] text-foreground/40">{cell.displayName}</span>
                          )}
                        </td>
                      ))}
                      <td className="py-3 pl-4 text-right text-xs">
                        <Count lessons={subject.lessonCount} quizzes={subject.quizCount} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {zeroContent.length > 0 && (
          <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-5">
            <h2 className="text-sm font-semibold text-amber-100">
              {zeroContent.length} subject{zeroContent.length === 1 ? "" : "s"} with no published content
            </h2>
            <p className="mt-1 text-sm text-foreground/60">
              These subject records exist in the catalogue but have no lessons or quizzes. They are hidden from
              the student portal and from the subject-level panel until content is added.
            </p>
            <p className="mt-3 flex flex-wrap gap-2">
              {zeroContent.map((subject) => (
                <span
                  key={subject.id}
                  className="rounded-full border border-foreground/10 bg-background/40 px-2.5 py-1 text-xs text-foreground/60"
                >
                  {subject.name} <span className="text-foreground/35">({subject.code})</span>
                </span>
              ))}
            </p>
          </section>
        )}
      </div>
    </DeveloperPage>
  );
}
