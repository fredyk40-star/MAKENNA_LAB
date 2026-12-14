import Link from "next/link";
import { ArrowLeft, BookOpen, Sparkles } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { kgModesForLevel } from "@/lib/kg/activity-modes";
import type { KgArea, KgLevel } from "@/lib/kg/curriculum";
import { buildBuildSpellSession } from "@/lib/kg/build-spell";
import { buildListenTapSession } from "@/lib/kg/listen-tap";
import { buildMatchSortSession } from "@/lib/kg/match-sort";
import { buildMiniQuizSession } from "@/lib/kg/mini-quiz";
import { buildPronounceSpeakSession } from "@/lib/kg/pronounce-speak";
import { buildTraceWriteSession } from "@/lib/kg/trace-write";
import type { StudentIdentity } from "@/lib/student/dto";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:-translate-y-0.5 hover:bg-foreground/10 active:scale-95 motion-reduce:transition-none";

const ACTIVITY_PILL =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95 motion-reduce:transition-none";

export function KgAreaView({
  identity,
  level,
  area,
}: {
  identity: StudentIdentity;
  level: KgLevel;
  area: KgArea;
}) {
  const modes = kgModesForLevel(level.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow={`${level.shortName} · Learning area`}
      title={area.title}
      description={area.description}
      wide
    >
      <div className="flex flex-wrap gap-2">
        <Link href="/student/kg" data-student-sound="tap" className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to my classroom
        </Link>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-4 text-xs font-semibold text-emerald-100">
          {area.topics.length} topics
        </span>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.4fr_1fr]">
        <StudentCard title="Things to learn" description="Tap a ready activity when you see one." icon={BookOpen} tone="emerald">
          {area.topics.length === 0 ? (
            <EmptyState icon={BookOpen}>No topics are listed for this area yet.</EmptyState>
          ) : (
            <ol className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              {area.topics.map((topic, index) => {
                const listenReady =
                  identity.permissions.quizzesEnabled &&
                  Boolean(buildListenTapSession(level.id, area.id, index));
                const traceReady =
                  identity.permissions.lessonsEnabled &&
                  Boolean(buildTraceWriteSession(level.id, area.id, index));
                const matchReady =
                  identity.permissions.quizzesEnabled &&
                  Boolean(buildMatchSortSession(level.id, area.id, index));
                const speakReady =
                  identity.permissions.lessonsEnabled &&
                  Boolean(buildPronounceSpeakSession(level.id, area.id, index));
                const buildReady =
                  identity.permissions.quizzesEnabled &&
                  Boolean(buildBuildSpellSession(level.id, area.id, index));
                const quizReady =
                  identity.permissions.quizzesEnabled &&
                  Boolean(buildMiniQuizSession(level.id, area.id, index));
                return (
                  <li
                    key={topic}
                    className="student-card-lift group flex min-h-24 items-start gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-sm font-bold text-emerald-200 transition-transform duration-300 group-hover:scale-110">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-foreground/85">{topic}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {listenReady && (
                          <Link
                            href={`/student/kg/${area.id}/listen-tap/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-sky-400/35 bg-sky-400/10 text-sky-100 hover:bg-sky-400/15`}
                          >
                            🎧 Listen &amp; Tap
                          </Link>
                        )}
                        {speakReady && (
                          <Link
                            href={`/student/kg/${area.id}/pronounce-speak/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-rose-400/35 bg-rose-400/10 text-rose-100 hover:bg-rose-400/15`}
                          >
                            🎤 Pronounce &amp; Speak
                          </Link>
                        )}
                        {traceReady && (
                          <Link
                            href={`/student/kg/${area.id}/trace-write/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-emerald-400/35 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/15`}
                          >
                            ✏️ Trace &amp; Write
                          </Link>
                        )}
                        {matchReady && (
                          <Link
                            href={`/student/kg/${area.id}/match-sort/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-amber-400/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/15`}
                          >
                            🧩 Match &amp; Sort
                          </Link>
                        )}
                        {buildReady && (
                          <Link
                            href={`/student/kg/${area.id}/build-spell/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-teal-400/35 bg-teal-400/10 text-teal-100 hover:bg-teal-400/15`}
                          >
                            🔤 Build &amp; Spell
                          </Link>
                        )}
                        {quizReady && (
                          <Link
                            href={`/student/kg/${area.id}/mini-quiz/${index}`}
                            data-student-sound="tap"
                            className={`${ACTIVITY_PILL} border-rose-400/35 bg-rose-400/10 text-rose-100 hover:bg-rose-400/15`}
                          >
                            ⭐ Mini-Quiz &amp; Rewards
                          </Link>
                        )}
                        {!listenReady && !speakReady && !traceReady && !matchReady && !buildReady && !quizReady && (
                          <span className="inline-flex min-h-11 items-center rounded-full px-1 text-[10px] font-semibold uppercase tracking-wide text-foreground/35">
                            Soon
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-3 text-xs leading-relaxed text-foreground/50">
            🎧, 🧩, 🔤 and ⭐ save real results through the reward ledger. ✏️ and 🎤 are practice only and record no XP or stars.
            Other activities are being added step by step.
          </p>
        </StudentCard>

        <StudentCard title="How we will practise" description="The fun ways you will learn here." icon={Sparkles} tone="emerald">
          <ul className="space-y-3">
            {modes.map((mode) => (
              <li key={mode.id} className="student-card-lift flex items-start gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-xl" aria-hidden>
                  {mode.glyph}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{mode.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-foreground/55">{mode.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </StudentCard>
      </div>
    </StudentShell>
  );
}
