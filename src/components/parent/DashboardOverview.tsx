"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  BellRing,
  BookOpenCheck,
  Check,
  Headphones,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { NotificationAttachmentList } from "@/components/notifications/NotificationAttachmentList";
import { RobotMascot } from "@/components/shared/illustrations/RobotMascot";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { DashboardData, NotificationItem } from "@/lib/parent/dto";
import { avatarLook, formatDate } from "@/lib/parent/format";

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4">
      <div className={`flex size-8 items-center justify-center rounded-xl border sm:size-10 ${tone}`}>
        <Icon className="size-4 sm:size-5" aria-hidden />
      </div>
      <p className="mt-2 text-lg font-bold leading-tight text-foreground sm:mt-4 sm:text-2xl">{value}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-foreground/55 sm:mt-1 sm:text-xs">{label}</p>
    </div>
  );
}

export function DashboardOverview({ data }: { data: DashboardData }) {
  const { post } = useAuthFetch();
  const [notifications, setNotifications] = useState<NotificationItem[]>(data.notifications);
  const maxXp = Math.max(1, ...data.activity.map((point) => point.xp));

  async function markRead(id: string) {
    const result = await post(`/api/parent/notifications/${id}/read`, {});
    if (!result.ok) return;
    setNotifications((current) =>
      current.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Registered children" value={data.summary.childCount} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-600" />
        <StatCard icon={BookOpenCheck} label="Lessons completed" value={data.summary.lessonsCompleted} tone="border-sky-400/25 bg-sky-400/10 text-sky-600" />
        <StatCard icon={Target} label="Average quiz score" value={data.summary.averageQuizScore === null ? "—" : `${data.summary.averageQuizScore}%`} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-600" />
        <StatCard icon={Award} label="Achievements unlocked" value={data.summary.achievements} tone="border-amber-400/25 bg-amber-400/10 text-amber-600" />
        <StatCard icon={Sparkles} label="Active learners" value={data.summary.activeChildren} tone="border-cyan-400/25 bg-cyan-400/10 text-cyan-600" />
        <StatCard icon={BellRing} label="Unread notifications" value={data.summary.unreadNotifications} tone="border-rose-400/25 bg-rose-400/10 text-rose-600" />
        <StatCard icon={Headphones} label="KG phonics progress" value={`${data.summary.kgPhonicsProgress.completedSoundGroups.length}/${data.summary.kgPhonicsProgress.totalSoundGroups} sound groups`} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-600" />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ParentCard
            title="Your learners"
            description="A quick snapshot of every child linked to your account."
            icon={Users}
            tone="emerald"
            action={
              <Link href="/parent/children" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">
                Manage children
              </Link>
            }
          >
            {data.children.length === 0 ? (
              <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-foreground/15 p-6 sm:flex-row sm:items-center">
                <RobotMascot className="size-24 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">Your learning journey starts here</p>
                  <p className="mt-1 text-sm text-foreground/55">Add a child profile to unlock lessons, quizzes and progress reports.</p>
                  <Link href="/parent/children/new" className="mt-4 inline-flex rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground">
                    Add a child
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {data.children.map((child) => {
                  const look = avatarLook(child.avatarId);
                  return (
                    <li key={child.id} className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
                      <div className="flex items-center gap-3">
                        <span className={`flex size-11 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-xl ring-2 ${look.ring}`}>
                          {look.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{child.firstName} {child.lastName ?? ""}</p>
                          <p className="text-xs text-foreground/50">{child.ageGroup.name} · Age {child.ageYears}</p>
                        </div>
                        <span className={`ml-auto rounded-full px-2.5 py-1 text-[11px] font-semibold ${child.status === "active" ? "bg-emerald-400/15 text-emerald-600" : "bg-amber-400/15 text-amber-600"}`}>
                          {child.status === "active" ? "Active" : "Paused"}
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="rounded-lg bg-foreground/5 p-2"><p className="font-bold text-foreground">{child.lessonsCompleted}</p><p className="text-foreground/45">Lessons</p></div>
                        <div className="rounded-lg bg-foreground/5 p-2"><p className="font-bold text-foreground">{child.averageQuizScore === null ? "—" : `${child.averageQuizScore}%`}</p><p className="text-foreground/45">Quiz avg.</p></div>
                        <div className="rounded-lg bg-foreground/5 p-2"><p className="font-bold text-foreground">{child.achievements}</p><p className="text-foreground/45">Badges</p></div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </ParentCard>
        </div>

        <ParentCard title="Learning activity" description="XP earned over the last 7 days." icon={TrendingUp} tone="violet">
          {data.activity.length === 0 ? (
            <p className="rounded-xl border border-dashed border-foreground/15 p-5 text-sm text-foreground/50">No XP activity yet. Completed lessons and quizzes will appear here.</p>
          ) : (
            <div className="flex h-40 gap-2">
              {data.activity.map((point) => (
                <div key={point.date} className="flex flex-1 flex-col items-center gap-2" title={`${point.date}: ${point.xp} XP`}>
                  <div className="flex w-full flex-1 items-end">
                    <div className="w-full rounded-t-lg bg-linear-to-t from-emerald-500/40 to-cyan-300" style={{ height: `${Math.max(8, (point.xp / maxXp) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-foreground/45">{point.date.slice(8)}</span>
                </div>
              ))}
            </div>
          )}
        </ParentCard>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <ParentCard title="Recently completed lessons" description="The latest learning wins across your children." icon={BookOpenCheck} href="/parent/progress">
          {data.recentLessons.length === 0 ? (
            <p className="text-sm text-foreground/50">No completed lessons yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recentLessons.map((lesson) => (
                <li key={lesson.id} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600"><BookOpenCheck className="size-4" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{lesson.title}</p>
                    <p className="text-xs text-foreground/45">{lesson.childName} · {formatDate(lesson.completedAt)}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-emerald-600">{lesson.progressPercent}%</span>
                </li>
              ))}
            </ul>
          )}
        </ParentCard>

        <ParentCard title="Quiz performance" description="Recent scores and achievements." icon={Target} href="/parent/reports">
          {data.quizPerformance.length === 0 && data.achievements.length === 0 ? (
            <p className="text-sm text-foreground/50">Quiz results and badges will show up here.</p>
          ) : (
            <div className="space-y-5">
              {data.quizPerformance.length > 0 && (
                <ul className="space-y-3">
                  {data.quizPerformance.map((quiz) => (
                    <li key={`${quiz.childName}-${quiz.quizTitle}-${quiz.completedAt}`} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-600"><Target className="size-4" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{quiz.quizTitle}</p>
                        <p className="text-xs text-foreground/45">{quiz.childName} · {formatDate(quiz.completedAt)}</p>
                      </div>
                      <span className="text-sm font-bold text-foreground">{quiz.score}%</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.achievements.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-amber-600">Achievements</p>
                  <ul className="flex flex-wrap gap-2">
                    {data.achievements.map((item) => (
                      <li key={item.id} className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-600">
                        <Award className="size-3.5" aria-hidden /> {item.title} · {item.childName}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </ParentCard>
      </div>

      <ParentCard
        title="Notifications"
        description="Updates about your children's learning activity."
        icon={BellRing}
        tone="rose"
        collapsible
        defaultOpen={data.notifications.some((item) => !item.read)}
        action={
          <Link href="/parent/notifications" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">
            View all
          </Link>
        }
      >
        {notifications.length === 0 ? (
          <p className="text-sm text-foreground/50">You&apos;re all caught up.</p>
        ) : (
          <ul className="space-y-3">
            {notifications.map((item) => (
              <li key={item.id} className={`flex items-start gap-3 rounded-xl border p-3 ${item.read ? "border-foreground/8 bg-foreground/3" : "border-sky-400/20 bg-sky-400/5"}`}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600"><BellRing className="size-4" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  {item.senderName && (
                    <p className="mb-1 text-[11px] font-bold tracking-wide text-emerald-700">{item.senderName}</p>
                  )}
                  <p className="text-sm font-medium text-foreground">{item.title}</p>
                  {item.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground/65">{item.body}</p>}
                  <NotificationAttachmentList attachments={item.attachments} />
                  {item.actionUrl && (
                    <a
                      href={item.actionUrl}
                      target={item.actionUrl.startsWith("https://") ? "_blank" : undefined}
                      rel={item.actionUrl.startsWith("https://") ? "noreferrer" : undefined}
                      className="mt-3 inline-flex min-h-9 items-center rounded-full bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
                    >
                      {item.actionLabel || "Open"}
                    </a>
                  )}
                  <p className="mt-1 text-xs text-foreground/35">{formatDate(item.createdAt)}</p>
                </div>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markRead(item.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/10"
                  >
                    <Check className="size-3.5" aria-hidden /> Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </ParentCard>
    </div>
  );
}
