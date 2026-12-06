import type { Metadata } from "next";
import { BookOpen, GraduationCap, Users } from "lucide-react";

import { TeacherClassPanel } from "@/components/teacher/TeacherClassPanel";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { requireTeacherPageUser } from "@/lib/teacher/context";
import {
  getTeacherClassroom,
  listAssignableLessons,
  listAssignableQuizzes,
  listTeacherClasses,
} from "@/services/teacher";

export const metadata: Metadata = { title: "My classes | MAKENNA LAB" };
export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const user = await requireTeacherPageUser();
  const classes = await listTeacherClasses(user.id);

  const rooms = await Promise.all(
    classes.map(async (classroom) => {
      const [detail, lessons, quizzes] = await Promise.all([
        getTeacherClassroom(user.id, classroom.id),
        listAssignableLessons(classroom.id),
        listAssignableQuizzes(classroom.id),
      ]);
      return { classroom, detail, lessons, quizzes };
    }),
  );

  return (
    <TeacherShell
      user={user}
      title="My classes"
      description="Class rosters, learning progress and the lessons you have set. Only classes linked to your account are shown."
    >
      {rooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/15 p-10 text-center">
          <GraduationCap className="mx-auto size-8 text-foreground/30" aria-hidden />
          <p className="mt-3 font-semibold text-foreground">No classes linked yet</p>
          <p className="mt-1 text-sm text-foreground/50">
            Ask a MAKENNA LAB administrator to link your teacher account to a school class.
          </p>
        </div>
      ) : (
        rooms.map(({ classroom, detail, lessons, quizzes }) => (
          <section
            key={classroom.id}
            className="rounded-2xl border border-foreground/12 bg-foreground/5 p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-foreground">{classroom.name}</h2>
                <p className="mt-1 text-xs text-foreground/45">
                  {classroom.levelName ?? "School class"} · {detail.classroom.childCount} learner
                  {detail.classroom.childCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-sky-100">
                  <Users className="size-3.5" aria-hidden /> {detail.classroom.childCount}{" "}
                  {detail.classroom.childCount === 1 ? "learner" : "learners"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-emerald-100">
                  <BookOpen className="size-3.5" aria-hidden />{" "}
                  {detail.roster.reduce((sum, child) => sum + child.lessonsCompleted, 0)}{" "}
                  {detail.roster.reduce((sum, child) => sum + child.lessonsCompleted, 0) === 1
                    ? "lesson completed"
                    : "lessons completed"}
                </span>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto rounded-xl border border-foreground/10">
              <table className="w-full min-w-[300px] text-left text-sm sm:min-w-[560px]">
                <thead className="bg-black/20 text-xs uppercase tracking-wider text-foreground/40">
                  <tr>
                    <th className="px-4 py-3">Learner</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Level</th>
                    <th className="hidden px-4 py-3 sm:table-cell">XP</th>
                    <th className="px-4 py-3">Lessons done</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Last activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {detail.roster.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-5 text-sm text-foreground/50">
                        No learners have joined this class yet. A parent links a child to the class from the child profile.
                      </td>
                    </tr>
                  ) : (
                    detail.roster.map((child) => {
                      const look = avatarLook(child.avatarId);
                      return (
                        <tr key={child.id}>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-2">
                              <span className={`flex size-8 items-center justify-center rounded-lg bg-linear-to-br ${look.gradient} text-sm`}>
                                {look.emoji}
                              </span>
                              <span className="text-foreground/80">{child.firstName}</span>
                            </span>
                          </td>
                          <td className="hidden px-4 py-3 text-foreground/60 sm:table-cell">{child.level}</td>
                          <td className="hidden px-4 py-3 font-semibold text-foreground/80 sm:table-cell">{child.xpTotal}</td>
                          <td className="px-4 py-3 text-foreground/60">{child.lessonsCompleted}</td>
                          <td className="hidden px-4 py-3 text-xs text-foreground/45 sm:table-cell">{formatDate(child.lastActivityAt)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6">
              <TeacherClassPanel
                classId={classroom.id}
                assignments={detail.assignments}
                lessons={lessons}
                quizzes={quizzes}
                quizAssignments={detail.quizAssignments}
              />
            </div>
          </section>
        ))
      )}

      <p className="text-xs text-foreground/35">
        Learner names are shown only for classes your account is linked to. Teachers cannot edit scores,
        rewards or learner profiles.
      </p>
    </TeacherShell>
  );
}
