import Link from "next/link";
import {
  Award,
  BookOpen,
  Bot,
  ClipboardCheck,
  Clock3,
  Rocket,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentHeroCarousel, type StudentSlide } from "@/components/student/StudentHeroCarousel";
import { StudentInviteCard } from "@/components/student/StudentInviteCard";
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
    <div className="student-card-lift rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
      <span className={`flex size-9 items-center justify-center rounded-xl border ${tone}`}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <p className="mt-3 text-xl font-bold text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-foreground/50">{label}</p>
    </div>
  );
}

export function StudentDashboardOverview({
  data,
  quizSummary,
}: {
  data: StudentDashboardData;
  quizSummary?: { total: number; pending: number; completed: number };
}) {
  const { identity, stats } = data;
  const look = avatarLook(identity.avatarId);
  const tone = personalize(identity.ageGroup);
  const levelProgress = Math.max(0, Math.min(100, 100 - stats.xpToNext));
  const maxXp = Math.max(1, ...data.activity.map((point) => point.xp));
  const pendingQuizzes = quizSummary?.pending ?? 0;
  const completedChallenges = data.dailyChallenges.filter((challenge) => challenge.completed).length;
  const nextLesson = data.continueLearning[0];
  const slides: StudentSlide[] = [];

  if (nextLesson) {
    slides.push({
      id: "continue",
      emoji: "📚",
      eyebrow: "Keep going",
      title: nextLesson.title,
      description: "Your next lesson is ready. A few minutes now keeps your streak alive.",
      href: "/student/continue",
      cta: "Continue learning",
      tone: "sky",
    });
  }
  slides.push({
    id: "quizzes",
    emoji: pendingQuizzes > 0 ? "✏️" : "🎯",
    eyebrow: pendingQuizzes > 0 ? "Waiting for you" : "Practice",
    title: pendingQuizzes > 0 ? `${pendingQuizzes} quiz${pendingQuizzes === 1 ? "" : "zes"} to try` : "Sharpen your skills",
    description: pendingQuizzes > 0 ? "Answer a few questions and earn XP for every correct one." : "A quick quiz is a fun way to see what you have mastered.",
    href: "/student/quizzes",
    cta: pendingQuizzes > 0 ? "Start a quiz" : "Browse quizzes",
    tone: pendingQuizzes > 0 ? "rose" : "emerald",
  });
  if (data.dailyChallenges.length > 0) {
    const remaining = data.dailyChallenges.length - completedChallenges;
    slides.push({
      id: "challenges",
      emoji: "⚡",
      eyebrow: "Daily mission",
      title: remaining > 0 ? `${remaining} challenge${remaining === 1 ? "" : "s"} left today` : "All challenges complete!",
      description: remaining > 0 ? "Small missions, real rewards. Finish today's set to collect stars." : "Great work. Come back tomorrow for a fresh set of missions.",
      href: "/student/challenges",
      cta: remaining > 0 ? "View challenges" : "See my stars",
      tone: "violet",
    });
  }
  slides.push({
    id: "badges",
    emoji: "🏆",
    eyebrow: "Badge shelf",
    title: data.achievements.length > 0 ? `${data.achievements.length} badge${data.achievements.length === 1 ? "" : "s"} earned` : "Your first badge awaits",
    description:
      data.achievements.length > 0
        ? "Look at everything you have unlocked so far — and what is next."
        : "Finish a lesson, quiz or game to unlock a shiny new badge.",
    href: "/student/achievements",
    cta: "Open badges",
    tone: "amber",
  });

  return (
    <div className="space-y-6">
      <StudentHeroCarousel slides={slides.slice(0, 4)} />

      <StudentCard tone="emerald">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className={`flex size-20 shrink-0 items-center justify-center rounded-3xl bg-linear-to-br text-4xl ring-4 ${look.gradient} ${look.ring}`}>
            {look.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
              Welcome back, {identity.firstName}!
            </p>
            <h2 className="mt-1 text-2xl font-bold text-foreground">
              {tone.tagline}
            </h2>
            <p className="mt-2 text-sm text-foreground/60">{tone.instructions}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600">
                Level {stats.level}
              </span>
              <span className="rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-600">
                {stats.xpTotal} XP
              </span>
              <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-600">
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
        <StatTile icon={BookOpen} label="Lessons done" value={stats.lessonsCompleted} tone="border-sky-400/25 bg-sky-400/10 text-sky-600" />
        <StatTile icon={Target} label="Quiz average" value={stats.averageQuizScore === null ? "—" : `${stats.averageQuizScore}%`} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-600" />
        <StatTile icon={Award} label="Badges" value={stats.achievements} tone="border-amber-400/25 bg-amber-400/10 text-amber-600" />
        <StatTile icon={Rocket} label="Certificates" value={stats.certificates} tone="border-rose-400/25 bg-rose-400/10 text-rose-600" />
        <StatTile icon={Star} label="Stars" value={stats.stars} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-600" />
        <StatTile icon={TrendingUp} label="Total XP" value={stats.xpTotal} tone="border-cyan-400/25 bg-cyan-400/10 text-cyan-600" />
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Invite friends</h2>
          <p className="text-sm text-foreground/55">Share your personal link. When 10 friends verify their accounts, you get an airtime reward.</p>
        </div>
        <StudentInviteCard />
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
        <Link href="/student/subjects" data-student-sound="tap" className="student-card-lift animate-stagger-in group block rounded-2xl border border-sky-400/20 bg-sky-400/5 p-5 hover:border-sky-400/35 hover:bg-sky-400/10">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-400/15 text-sky-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><BookOpen className="size-5" aria-hidden /></span>
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">My subjects</h3>
          <p className="mt-1 text-sm text-foreground/55">Pick a subject and keep your learning streak going.</p>
          <p className="mt-4 text-xs font-semibold text-sky-600">{data.subjects.length} subject{data.subjects.length === 1 ? "" : "s"} available</p>
        </Link>

        <Link href="/student/challenges" data-student-sound="tap" className="student-card-lift animate-stagger-in group block rounded-2xl border border-violet-400/20 bg-violet-400/5 p-5 hover:border-violet-400/35 hover:bg-violet-400/10">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-violet-400/15 text-violet-300 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Target className="size-5" aria-hidden /></span>
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">Daily challenges</h3>
          <p className="mt-1 text-sm text-foreground/55">Small missions, real rewards.</p>
          <p className="mt-4 text-xs font-semibold text-violet-200">
            {data.dailyChallenges.filter((c) => c.completed).length}/{data.dailyChallenges.length} completed
          </p>
        </Link>

        <Link href="/student/continue" data-student-sound="tap" className="student-card-lift animate-stagger-in group block rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5 hover:border-cyan-400/35 hover:bg-cyan-400/10">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-cyan-400/15 text-cyan-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Clock3 className="size-5" aria-hidden /></span>
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">Continue learning</h3>
          <p className="mt-1 text-sm text-foreground/55">Jump back into your latest lessons.</p>
          <p className="mt-4 truncate text-xs font-semibold text-cyan-600">
            {data.continueLearning[0] ? `Next: ${data.continueLearning[0].title}` : "No lesson in progress yet"}
          </p>
        </Link>

        <Link href="/student/recommended" data-student-sound="tap" className="student-card-lift animate-stagger-in group block rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 hover:border-amber-400/35 hover:bg-amber-400/10">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Sparkles className="size-5" aria-hidden /></span>
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">Recommended for you</h3>
          <p className="mt-1 text-sm text-foreground/55">{`Chosen for ${identity.ageGroup.name}.`}</p>
          <p className="mt-4 text-xs font-semibold text-amber-600">{data.recommendations.length} suggestion{data.recommendations.length === 1 ? "" : "s"}</p>
        </Link>

        <Link href="/student/quizzes" data-student-sound="tap" className={`student-card-lift animate-stagger-in group relative block overflow-hidden rounded-2xl border p-5 ${(quizSummary?.pending ?? 0) > 0 ? "border-rose-400/40 bg-rose-500/10 hover:bg-rose-500/15" : "border-emerald-400/20 bg-emerald-400/5 hover:border-emerald-400/35 hover:bg-emerald-400/10"}`}>
          {(quizSummary?.pending ?? 0) > 0 && (
            <>
              <span className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-rose-400/50 animate-pulse" aria-hidden />
              <span className="pointer-events-none absolute -inset-[1px] rounded-2xl bg-[conic-gradient(from_0deg,transparent_0%,rgba(251,113,133,0.9)_10%,transparent_20%,transparent_100%)] animate-[spin_3s_linear_infinite] opacity-60 [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [mask-composite:exclude] p-[2px]" aria-hidden />
            </>
          )}
          <div className="relative flex items-start justify-between gap-3">
            <span className={`flex size-11 items-center justify-center rounded-2xl ${(quizSummary?.pending ?? 0) > 0 ? "bg-rose-400/20 text-rose-600" : "bg-emerald-400/15 text-emerald-600"}`}><ClipboardCheck className="size-5" aria-hidden /></span>
            <div className="flex items-center gap-2">
              {(quizSummary?.pending ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-400/40">
                  <span className="size-1.5 rounded-full bg-rose-300 animate-pulse" aria-hidden />
                  {quizSummary?.pending} new
                </span>
              )}
              <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
            </div>
          </div>
          <h3 className="relative mt-4 text-lg font-semibold text-foreground">Quizzes</h3>
          <p className="relative mt-1 text-sm text-foreground/55">{(quizSummary?.pending ?? 0) > 0 ? "You have quiz waiting. Tap to start!" : "Practice and test what you know."}</p>
          <div className="relative mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-foreground/10 px-2.5 py-1 text-foreground/75">{quizSummary?.total ?? 0} total</span>
            <span className={`rounded-full px-2.5 py-1 ${(quizSummary?.pending ?? 0) > 0 ? "bg-rose-500/20 text-rose-600" : "bg-emerald-500/15 text-emerald-600"}`}>{quizSummary?.pending ?? 0} to do</span>
            <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-sky-600">{quizSummary?.completed ?? 0} done</span>
          </div>
        </Link>

        <Link href="/student/rewards" data-student-sound="tap" className="student-card-lift animate-stagger-in group block rounded-2xl border border-orange-400/20 bg-orange-400/5 p-5 hover:border-orange-400/35 hover:bg-orange-400/10">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-orange-400/15 text-orange-300 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Trophy className="size-5" aria-hidden /></span>
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/55">Open</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">Weekly challenge</h3>
          <p className="mt-1 text-sm text-foreground/55">See your rank and XP for the last 7 days in your age group.</p>
          <p className="mt-4 text-xs font-semibold text-orange-200">View leaderboard →</p>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <StudentCard
          title="Achievement badges"
          description="Badges you earned."
          icon={Award}
          tone="amber"
          action={<Link href="/student/achievements" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">View all</Link>}
        >
          {data.achievements.length === 0 ? (
            <EmptyState>Complete a lesson, quiz or game to unlock your first badge.</EmptyState>
          ) : (
            <Link href="/student/achievements" className="block rounded-xl transition hover:bg-foreground/5 -m-1 p-1">
              <ul className="flex flex-wrap gap-2">
                {data.achievements.slice(0, 4).map((achievement) => (
                  <li key={achievement.id} className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-600">
                    <Award className="size-3.5" aria-hidden /> {achievement.title}
                  </li>
                ))}
                {data.achievements.length > 4 && (
                  <li className="inline-flex items-center rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs font-semibold text-foreground/70">
                    +{data.achievements.length - 4} more
                  </li>
                )}
              </ul>
              <p className="mt-3 text-xs font-semibold text-amber-600">Tap to view all badges →</p>
            </Link>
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
              <Link href="/student/ai-tutor" data-student-sound="tap" className={`student-cta-sheen inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 font-semibold text-foreground transition hover:-translate-y-0.5 active:scale-95 ${tone.buttonSize}`}>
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
