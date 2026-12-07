import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BarChart3, GraduationCap, Target, Users } from "lucide-react";

import { TeacherShell } from "@/components/teacher/TeacherShell";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { requireTeacherPageUser } from "@/lib/teacher/context";
import { singleParam } from "@/lib/parent/report-filters";
import { getTeacherClassAnalytics, listTeacherClasses } from "@/services/teacher";

export const metadata: Metadata = { title: "Class analytics | MAKENNA LAB" };
export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ classId?: string | string[] }>;
};

export default async function TeacherAnalyticsPage({ searchParams }: Props) {
  const user = await requireTeacherPageUser();
  const query = await searchParams;
  const classes = await listTeacherClasses(user.id);
  const requested = singleParam(query.classId);
  const selected = classes.find((classroom) => classroom.id === requested) ?? classes[0] ?? null;
  const analytics = selected ? await getTeacherClassAnalytics(user.id, selected.id) : null;

  return (
    <TeacherShell
      user={user}
      title="Class analytics"
      description="Mastery by subject, per-learner progress and the learners who have gone quiet."
    >
      {!selected || !analytics ? (
        <div className="rounded-2xl border border-dashed border-foreground/15 p-10 text-center">
          <GraduationCap className="mx-auto size-8 text-foreground/30" aria-hidden />
          <p className="mt-3 font-semibold text-foreground">No classes linked yet</p>
          <p className="mt-1 text-sm text-foreground/50">
            Analytics appear once an administrator links your account to a school class.
          </p>
        </div>
      ) : (
        <>
          <form method="get" action="/teacher/analytics" className="flex flex-wrap items-end gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <label className="flex w-full min-w-0 flex-1 basis-full flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground/45 sm:w-auto sm:min-w-[220px] sm:basis-auto">
              Class
              <select
                name="classId"
                defaultValue={selected.id}
                className="w-full min-w-0 rounded-xl border border-foreground/15 bg-black/30 px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/60"
              >
                {classes.map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.name}
                    {classroom.levelName ? ` · ${classroom.levelName}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
            >
              View class
            </button>
          </form>

          <section className="rounded-2xl border border-foreground/12 bg-foreground/5 p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-foreground">{analytics.classroom.name}</h2>
                <p className="mt-1 text-xs text-foreground/45">
                  {analytics.classroom.levelName ?? "School class"} · {analytics.summary.learners}{" "}
                  {analytics.summary.learners === 1 ? "learner" : "learners"}
                </p>
              </div>
              <Link
                href="/teacher/dashboard"
                className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10"
              >
                Manage assignments
              </Link>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                <Users className="size-4 text-sky-300" aria-hidden />
                <p className="mt-3 text-2xl font-bold text-foreground">{analytics.summary.activeThisWeek}</p>
                <p className="mt-1 text-xs text-foreground/50">Active in the last 7 days</p>
              </div>
              <div className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                <AlertTriangle className="size-4 text-amber-300" aria-hidden />
                <p className="mt-3 text-2xl font-bold text-foreground">{analytics.summary.atRisk}</p>
                <p className="mt-1 text-xs text-foreground/50">No activity for 7+ days</p>
              </div>
              <div className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                <Target className="size-4 text-emerald-300" aria-hidden />
                <p className="mt-3 text-2xl font-bold text-foreground">
                  {analytics.summary.averageQuizScore === null ? "—" : `${analytics.summary.averageQuizScore}%`}
                </p>
                <p className="mt-1 text-xs text-foreground/50">Average quiz score</p>
              </div>
              <div className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                <BarChart3 className="size-4 text-violet-300" aria-hidden />
                <p className="mt-3 text-2xl font-bold text-foreground">{analytics.summary.lessonCompletions}</p>
                <p className="mt-1 text-xs text-foreground/50">Lessons completed</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-foreground/12 bg-foreground/5 p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6">
            <h2 className="text-lg font-semibold text-foreground">Learner mastery</h2>
            <p className="mt-1 text-xs text-foreground/45">
              Lesson completions, quiz accuracy and the last time each learner was active.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-foreground/10">
              <table className="responsive-table w-full min-w-[640px] text-left text-sm">
                <thead className="bg-black/20 text-xs uppercase tracking-wider text-foreground/40">
                  <tr>
                    <th className="px-4 py-3">Learner</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3">Lessons</th>
                    <th className="px-4 py-3">Quizzes</th>
                    <th className="px-4 py-3">Avg score</th>
                    <th className="px-4 py-3">Last active</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {analytics.learners.length === 0 ? (
                    <tr>
                      <td colSpan={7} data-label="" className="px-4 py-5 text-sm text-foreground/50">
                        No learners have joined this class yet.
                      </td>
                    </tr>
                  ) : (
                    analytics.learners.map((learner) => {
                      const look = avatarLook(learner.avatarId);
                      return (
                        <tr key={learner.childId}>
                          <td data-label="Learner" className="px-4 py-3">
                            <span className="inline-flex items-center gap-2">
                              <span className={`flex size-8 items-center justify-center rounded-lg bg-linear-to-br ${look.gradient} text-sm`}>
                                {look.emoji}
                              </span>
                              <span className="text-foreground/80">{learner.firstName}</span>
                            </span>
                          </td>
                          <td data-label="Level" className="px-4 py-3 text-foreground/60">{learner.level}</td>
                          <td data-label="Lessons" className="px-4 py-3 text-foreground/70">{learner.lessonsCompleted}</td>
                          <td data-label="Quizzes" className="px-4 py-3 text-foreground/70">{learner.quizzesTaken}</td>
                          <td data-label="Avg score" className="px-4 py-3 font-semibold text-foreground">
                            {learner.averageQuizScore === null ? "—" : `${learner.averageQuizScore}%`}
                          </td>
                          <td data-label="Last active" className="px-4 py-3 text-xs text-foreground/45">
                            {learner.lastActivityAt ? formatDate(learner.lastActivityAt) : "No activity"}
                          </td>
                          <td data-label="Status" className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                learner.atRisk
                                  ? "bg-amber-400/15 text-amber-200"
                                  : "bg-emerald-400/15 text-emerald-200"
                              }`}
                            >
                              {learner.atRisk ? "At risk" : "On track"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-foreground/12 bg-foreground/5 p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6">
            <h2 className="text-lg font-semibold text-foreground">Subject mastery</h2>
            <p className="mt-1 text-xs text-foreground/45">Where the class has done the most work this term.</p>
            {analytics.subjects.length === 0 ? (
              <p className="mt-4 text-sm text-foreground/50">No lesson or quiz activity recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {analytics.subjects.map((subject) => (
                  <li key={subject.subjectId} className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-foreground">{subject.subjectName}</p>
                      <p className="text-xs text-foreground/50">
                        {subject.lessonsCompleted} {subject.lessonsCompleted === 1 ? "lesson" : "lessons"} ·{" "}
                        {subject.quizzesTaken} {subject.quizzesTaken === 1 ? "quiz" : "quizzes"}
                        {subject.averageQuizScore === null ? "" : ` · avg ${subject.averageQuizScore}%`}
                      </p>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-emerald-500 to-cyan-300"
                        style={{ width: `${Math.min(100, Math.round((subject.lessonsCompleted / Math.max(1, analytics.summary.lessonCompletions)) * 100))}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </TeacherShell>
  );
}
