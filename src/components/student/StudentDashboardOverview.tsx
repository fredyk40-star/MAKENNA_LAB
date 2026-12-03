import Link from "next/link";
import {
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock3,
  Gamepad2,
  Rocket,
  Sparkles,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { avatarLook } from "@/lib/parent/format";
import type { StudentDashboardData } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Award;
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
      <span className={`flex size-9 items-center justify-center rounded-xl border ${tone}`}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <p className="mt-3 text-xl font-bold text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-foreground/50">{label}</p>
    </div>
  );
}

export function StudentDashboardOverview({ data }: { data: StudentDashboardData }) {
  const { identity, stats } = data;
  const look = avatarLook(identity.avatarId);
  const tone = personalize(identity.ageGroup);
  const levelProgress = Math.max(0, Math.min(100, 100 - stats.xpToNext));
  const maxXp = Math.max(1, ...data.activity.map((point) => point.xp));

  return (
    <div className="space-y-6">
      <StudentCard tone="emerald">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className={`flex size-20 shrink-0 items-center justify-center rounded-3xl bg-linear-to-br text-4xl ring-4 ${look.gradient} ${look.ring}`}>
            {look.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              Welcome back, {identity.firstName}!
            </p>
            <h2 className="mt-1 text-2xl font-bold text-foreground">
              {tone.tagline}
            </h2>
            <p className="mt-2 text-sm text-foreground/60">{tone.instructions}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                Level {stats.level}
              </span>
              <span className="rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-100">
                {stats.xpTotal} XP
              </span>
              <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100">
                {stats.stars} stars
              </span>
              <span className="rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/60">
                {identity.ageGroup.name} · Age {identity.ageYears}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-1.5 flex justify-between text-xs text-foreground/55">
            <span>Progress to Level {stats.level + 1}</span>
            <span>{stats.xpToNext} XP to go</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-valuenow={levelProgress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-linear-to-r from-emerald-400 via-cyan-300 to-emerald-400" style={{ width: `${levelProgress}%` }} />
          </div>
        </div>
      </StudentCard>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile icon={BookOpen} label="Lessons done" value={stats.lessonsCompleted} tone="border-sky-400/25 bg-sky-400/10 text-sky-300" />
        <StatTile icon={Target} label="Quiz average" value={stats.averageQuizScore === null ? "—" : `${stats.averageQuizScore}%`} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-300" />
        <StatTile icon={Award} label="Badges" value={stats.achievements} tone="border-amber-400/25 bg-amber-400/10 text-amber-300" />
        <StatTile icon={Rocket} label="Certificates" value={stats.certificates} tone="border-rose-400/25 bg-rose-400/10 text-rose-300" />
        <StatTile icon={Star} label="Stars" value={stats.stars} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-300" />
        <StatTile icon={TrendingUp} label="Total XP" value={stats.xpTotal} tone="border-cyan-400/25 bg-cyan-400/10 text-cyan-300" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="lg:col-span-2">
          <StudentCard
            title="My subjects"
            description="Pick a subject and keep your learning streak going."
            icon={BookOpen}
            action={
              <Link href="/student/subjects" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">
                See all
              </Link>
            }
          >
            {data.subjects.length === 0 ? (
              <EmptyState icon={BookOpen}>No subjects are available for your learning profile yet. Check back soon.</EmptyState>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {data.subjects.slice(0, 6).map((subject) => (
                  <li key={subject.id}>
                    <Link
                      href={`/student/subjects/${subject.id}`}
                      className={`block rounded-xl border p-4 transition hover:border-foreground/30 hover:bg-foreground/5 ${tone.buttonSize}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-foreground/10 text-lg font-bold text-emerald-200">
                          {(subject.name ?? "?").charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{subject.name}</p>
                          <p className="text-xs text-foreground/45">{subject.completedLessons}/{subject.lessonCount} lessons</p>
                        </div>
                        <span className="ml-auto text-xs font-bold text-emerald-300">{subject.progressPercent}%</span>
                      </div>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${subject.progressPercent}%` }} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </StudentCard>
        </div>

        <StudentCard title="Daily challenges" description="Small missions, real rewards." icon={Target} tone="violet">
          {data.dailyChallenges.length === 0 ? (
            <EmptyState>No challenges are set for your age group yet.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.dailyChallenges.map((challenge) => (
                <li key={challenge.id} className="rounded-xl border border-foreground/10 bg-black/20 p-3">
                  <div className="flex items-start gap-2">
                    <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${challenge.completed ? "bg-emerald-400/20 text-emerald-300" : "bg-foreground/10 text-foreground/50"}`}>
                      {challenge.completed ? <CheckCircle2 className="size-4" aria-hidden /> : <Target className="size-3.5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{challenge.title}</p>
                      <p className="text-xs text-foreground/45">{challenge.progress}/{challenge.targetValue} · +{challenge.rewardXp} XP · +{challenge.rewardStars} ★</p>
                      {!challenge.completed && (
                        <Link
                          href={challenge.type === "game" ? "/student/games" : "/student/subjects"}
                          className="mt-2 inline-flex text-xs font-semibold text-emerald-300 hover:underline"
                        >
                          Find an activity →
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </StudentCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <StudentCard
          title="Continue learning"
          description="Jump back into your latest lessons."
          icon={Clock3}
          tone="sky"
        >
          {data.continueLearning.length === 0 ? (
            <EmptyState icon={BookOpen}>
              {identity.permissions.lessonsEnabled
                ? "No lessons started yet. Choose a subject to begin."
                : "Lessons are currently paused by your parent."}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.continueLearning.map((lesson) => (
                <li key={lesson.id}>
                  <Link href={`/student/lessons/${lesson.id}`} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3 transition hover:bg-foreground/10">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300"><BookOpen className="size-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{lesson.title}</p>
                      <p className="text-xs text-foreground/45">{lesson.subjectName} · {lesson.xpReward} XP</p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-emerald-300">{lesson.progressPercent}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </StudentCard>

        <StudentCard title="Recommended for you" description={`Chosen for ${identity.ageGroup.name}.`} icon={Sparkles} tone="amber">
          {data.recommendations.length === 0 ? (
            <EmptyState>More recommendations will appear as you learn.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.recommendations.map((item) => {
                const href = item.type === "lesson"
                  ? `/student/lessons/${item.id}`
                  : item.type === "quiz"
                    ? `/student/quizzes/${item.id}`
                    : `/student/games?game=${encodeURIComponent(item.id)}`;
                const Icon = item.type === "quiz" ? Target : item.type === "game" ? Gamepad2 : BookOpen;
                return (
                  <li key={`${item.type}-${item.id}`}>
                    <Link href={href} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3 transition hover:bg-foreground/10">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300"><Icon className="size-4" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                        <p className="text-xs text-foreground/45">{item.reason}</p>
                      </div>
                      <span className="shrink-0 text-[10px] uppercase tracking-wider text-foreground/35">{item.type}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </StudentCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <StudentCard
          title="Achievement badges"
          description="Every badge comes from something you really did."
          icon={Award}
          tone="amber"
          action={<Link href="/student/achievements" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">All badges</Link>}
        >
          {data.achievements.length === 0 ? (
            <EmptyState>Complete a lesson, quiz or game to unlock your first badge.</EmptyState>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {data.achievements.map((achievement) => (
                <li key={achievement.id} className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-100">
                  <Award className="size-3.5" aria-hidden /> {achievement.title}
                </li>
              ))}
            </ul>
          )}
        </StudentCard>

        <StudentCard title="Learning activity" description="XP earned in the last 7 days." icon={TrendingUp} tone="violet">
          {data.activity.length === 0 ? (
            <EmptyState>Your XP activity will appear here after your first activity.</EmptyState>
          ) : (
            <div className="flex h-32 gap-2">
              {data.activity.map((point) => (
                <div key={point.date} className="flex flex-1 flex-col items-center gap-1.5" title={`${point.date}: ${point.xp} XP`}>
                  <div className="flex w-full flex-1 items-end">
                    <div className="w-full rounded-t-lg bg-linear-to-t from-emerald-500/40 to-cyan-300" style={{ height: `${Math.max(8, (point.xp / maxXp) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-foreground/40">{point.date.slice(8)}</span>
                </div>
              ))}
            </div>
          )}
        </StudentCard>

        <StudentCard title="AI Tutor" description="Ask a question whenever you are stuck." icon={Bot} tone="emerald">
          {identity.permissions.aiTutorEnabled ? (
            <div className="flex h-full flex-col items-start gap-4">
              <p className="text-sm leading-relaxed text-foreground/60">
                Your tutor explains things in a way that fits your learning level and never makes up your progress.
              </p>
              <Link href="/student/ai-tutor" className={`inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 font-semibold text-foreground ${tone.buttonSize}`}>
                <Bot className="size-4" aria-hidden /> Chat with tutor
              </Link>
            </div>
          ) : (
            <EmptyState>Your parent has not enabled the AI Tutor yet.</EmptyState>
          )}
        </StudentCard>
      </div>
    </div>
  );
}
