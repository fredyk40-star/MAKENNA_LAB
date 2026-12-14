import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Flame,
  Sparkles,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";

import { KgLevelHero, KgReferenceGallery } from "@/components/kg/KgClassroom";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { kgThematicUnitAreaId, type KgLevel } from "@/lib/kg/curriculum";
import type { StudentDashboardData } from "@/lib/student/dto";

const AREA_STYLES: Record<string, { glyph: string; border: string; text: string }> = {
  "language-literacy": { glyph: "🔤", border: "border-emerald-400/30 bg-emerald-400/10", text: "text-emerald-200" },
  mathematics: { glyph: "🔢", border: "border-sky-400/30 bg-sky-400/10", text: "text-sky-200" },
  "our-world": { glyph: "🌍", border: "border-amber-400/30 bg-amber-400/10", text: "text-amber-200" },
  "environmental-social": { glyph: "🌍", border: "border-amber-400/30 bg-amber-400/10", text: "text-amber-200" },
  "creative-arts": { glyph: "🎨", border: "border-emerald-400/30 bg-emerald-400/10", text: "text-emerald-200" },
};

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
    <div className="student-card-lift min-h-24 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
      <span className={`flex size-10 items-center justify-center rounded-xl border ${tone}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-3 text-2xl font-bold text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-foreground/55">{label}</p>
    </div>
  );
}

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:-translate-y-0.5 hover:bg-foreground/10 active:scale-95 motion-reduce:transition-none";

export function KgDashboard({
  level,
  data,
}: {
  level: KgLevel;
  data: StudentDashboardData;
}) {
  const { stats, dailyChallenges, activity } = data;
  const maxXp = Math.max(1, ...activity.map((point) => point.xp));

  return (
    <div className="space-y-4 sm:space-y-6">
      <KgLevelHero level={level} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile icon={Sparkles} label="Level" value={stats.level} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-300" />
        <StatTile icon={Coins} label="XP earned" value={stats.xpTotal} tone="border-sky-400/25 bg-sky-400/10 text-sky-300" />
        <StatTile icon={Star} label="Stars" value={stats.stars} tone="border-amber-400/25 bg-amber-400/10 text-amber-300" />
        <StatTile icon={Flame} label="Day streak" value={stats.currentStreak} tone="border-emerald-400/25 bg-emerald-400/10 text-emerald-300" />
      </div>

      <StudentCard
        title="My learning areas"
        description="Choose an area to see what you will practise."
        icon={BookOpen}
        tone="emerald"
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {level.areas.map((area) => {
            const style = AREA_STYLES[area.id] ?? AREA_STYLES["language-literacy"]!;
            return (
              <li key={area.id}>
                <Link
                  href={`/student/kg/${area.id}`}
                  data-student-sound="tap"
                  className={`student-card-lift group flex items-center gap-3 rounded-2xl border p-3 hover:bg-foreground/10 motion-reduce:transition-none sm:gap-4 sm:p-4 ${style.border}`}
                >
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-foreground/10 text-2xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:size-16 sm:text-3xl"
                    aria-hidden
                  >
                    {style.glyph}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-foreground sm:text-lg">{area.title}</span>
                    <span className={`mt-1 block text-xs ${style.text}`}>{area.topics.length} things to try</span>
                  </span>
                  <ArrowRight className={`size-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 ${style.text}`} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </StudentCard>

      <StudentCard
        title="Official curriculum themes"
        description="The official Ghanaian themes your child is learning in kindergarten."
        icon={BookOpen}
        tone="violet"
      >
        {level.thematicUnits.length === 0 ? (
          <EmptyState icon={BookOpen}>No official curriculum themes are available yet.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {level.thematicUnits.map((unit) => {
              const areaId = kgThematicUnitAreaId(unit.id);
              const area = areaId ? level.areas.find((item) => item.id === areaId) : undefined;
              return (
                <li key={unit.id} className="student-card-lift rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4">
                  <p className="text-sm font-semibold text-foreground">{unit.strand}</p>
                  <p className="mt-0.5 text-xs text-foreground/60">{unit.subStrand}</p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-foreground/45">
                    Official {unit.officialCode} · Indicator {unit.indicatorCode} · PDF page {unit.sourcePage}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {area ? (
                      <Link href={`/student/kg/${area.id}`} data-student-sound="tap" className={PILL}>
                        Practise in {area.title} <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </StudentCard>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <StudentCard title="Daily challenge" description="A small mission for today." icon={Target} tone="violet">
          {dailyChallenges.length === 0 ? (
            <EmptyState icon={Target}>No challenge is set for your class today. Keep learning and check back.</EmptyState>
          ) : (
            <ul className="space-y-2.5 sm:space-y-3">
              {dailyChallenges.slice(0, 2).map((challenge) => {
                const percent = Math.min(100, Math.round((challenge.progress / Math.max(1, challenge.targetValue)) * 100));
                return (
                  <li key={challenge.id} className="student-card-lift rounded-2xl border border-foreground/10 bg-black/20 p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${challenge.completed ? "bg-emerald-400/20 text-emerald-300" : "bg-foreground/10 text-foreground/50"}`}>
                        {challenge.completed ? <CheckCircle2 className="size-5" aria-hidden /> : <Target className="size-4" aria-hidden />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-foreground">{challenge.title}</p>
                        <p className="mt-1 text-xs text-foreground/55">
                          {challenge.progress}/{challenge.targetValue} · +{challenge.rewardXp} XP · +{challenge.rewardStars} ★
                        </p>
                      </div>
                    </div>
                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10"
                      role="progressbar"
                      aria-label={challenge.title}
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-300" style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/student/rewards" data-student-sound="tap" className={PILL}>
              <Award className="size-4" aria-hidden /> My rewards
            </Link>
          </div>
        </StudentCard>

        <StudentCard title="My progress" description="Your real learning this week." icon={TrendingUp} tone="sky">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-3">
              <p className="text-2xl font-bold text-emerald-200">{stats.lessonsCompleted}</p>
              <p className="text-xs text-foreground/55">Lessons finished</p>
            </div>
            <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-3">
              <p className="text-2xl font-bold text-sky-200">
                {stats.averageQuizScore === null ? "—" : `${stats.averageQuizScore}%`}
              </p>
              <p className="text-xs text-foreground/55">Quiz average</p>
            </div>
          </div>
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground/45">XP each day</p>
            <div className="flex h-24 items-end gap-2" aria-label="XP earned over the last seven days">
              {activity.map((point) => (
                <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-lg bg-linear-to-t from-emerald-500 to-cyan-300"
                    style={{ height: `${Math.max(4, Math.round((point.xp / maxXp) * 100))}%` }}
                    title={`${point.date}: ${point.xp} XP`}
                  />
                  <span className="text-[10px] text-foreground/40">{point.date.slice(8)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/student/dashboard" data-student-sound="tap" className={PILL}>
              <BookOpen className="size-4" aria-hidden /> Full dashboard
            </Link>
            <Link href="/student/achievements" data-student-sound="tap" className={PILL}>
              <Award className="size-4" aria-hidden /> My badges
            </Link>
          </div>
        </StudentCard>
      </div>

      <KgReferenceGallery />
    </div>
  );
}
