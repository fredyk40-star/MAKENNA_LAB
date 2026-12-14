import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { SkipToContent } from "@/components/layout/SkipToContent";
import { StudentNav } from "@/components/student/StudentNav";
import { StudentDelight } from "@/components/student/StudentDelight";
import { PortalThemePicker } from "@/components/shared/PortalThemePicker";
import { StudentTopBar } from "@/components/student/StudentTopBar";
import { kgLevelFromLabel } from "@/lib/kg/curriculum";
import { personalize } from "@/lib/student/personalization";
import type { StudentIdentity } from "@/lib/student/dto";

/** Shared glass-morphism frame for every authenticated student page. */
export function StudentShell({
  identity,
  eyebrow,
  title,
  description,
  stats,
  heroAction,
  children,
  wide = false,
}: {
  identity: StudentIdentity;
  eyebrow: string;
  title: string;
  description: string;
  stats?: { level: number; xpTotal: number; stars: number; xpToNext?: number } | null;
  /** Optional call to action shown in the page hero (e.g. continue learning). */
  heroAction?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const tone = personalize(identity.ageGroup);
  // Developer-provisioned learners get the navy / grey / white theme.
  const customized = identity.username.startsWith("kid-");
  const showKg =
    identity.ageGroup.code === "kg1" ||
    identity.ageGroup.code === "kg2" ||
    kgLevelFromLabel(identity.schoolClass) !== null;

  return (
    <div className={`min-h-screen pt-[var(--makenna-safe-top)] text-foreground ${customized ? "bg-surface" : "bg-background"}`}>
      <SkipToContent />
      <StudentTopBar identity={identity} stats={stats} />

      {customized ? (
        <>
          <div aria-hidden className="pointer-events-none fixed left-1/4 top-16 h-[380px] w-[720px] rounded-full bg-slate-300/10 blur-[140px]" />
          <div aria-hidden className="pointer-events-none fixed right-0 top-96 h-[300px] w-[300px] rounded-full bg-blue-500/10 blur-[110px]" />
        </>
      ) : (
        <>
          <div aria-hidden className="pointer-events-none fixed left-1/4 top-16 h-[380px] w-[720px] rounded-full bg-emerald-500/10 blur-[140px]" />
          <div aria-hidden className="pointer-events-none fixed right-0 top-96 h-[300px] w-[300px] rounded-full bg-cyan-400/10 blur-[110px]" />
        </>
      )}

      <div className="relative mx-auto flex w-full max-w-[1600px] gap-6 px-4 pt-[calc(var(--header-height)+1rem)] sm:px-6 lg:px-8">
        <PortalSidebar
          label="My learning"
          footer={
            <div className="flex items-center justify-between rounded-2xl border border-foreground/10 bg-foreground/5 px-3 py-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-foreground/55">Theme</span>
              <PortalThemePicker role="student" />
            </div>
          }
        >
          <StudentNav permissions={identity.permissions} showKg={showKg} />
          <div className={`mt-4 rounded-2xl border p-4 ${tone.cardAccent}`}>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="size-3.5" aria-hidden /> {identity.ageGroup.name}
            </p>
            <p className="mt-2 text-xs leading-relaxed opacity-80">{tone.tagline}</p>
          </div>
        </PortalSidebar>

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 pt-4 pb-[calc(var(--bottom-nav-height)+var(--makenna-safe-bottom)+1.5rem)] sm:pt-6 md:pb-14"
        >
          <div className={wide ? "mx-auto w-full max-w-6xl" : "mx-auto w-full max-w-5xl"}>
            <div className="student-pop-in rounded-3xl border border-foreground/15 bg-foreground/5 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-600 sm:px-3 sm:py-1 sm:text-[11px]">
                <Sparkles className="size-3 sm:size-3.5" aria-hidden /> {eyebrow}
              </span>
              <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-foreground/60 sm:mt-1.5 sm:text-sm sm:leading-relaxed">{description}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:mt-3 sm:gap-2">
                {tone.focus.map((focus) => (
                  <span key={focus} className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-0.5 text-[10px] text-foreground/55 sm:px-3 sm:py-1 sm:text-[11px]">
                    {focus}
                  </span>
                ))}
                {heroAction ? <div className="sm:ml-auto">{heroAction}</div> : null}
              </div>
              {stats && typeof stats.xpToNext === "number" ? (
                <div className="mt-3 sm:mt-4">
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11px] text-foreground/55 sm:text-xs">
                    <span className="font-semibold text-foreground/75">
                      Progress to level {stats.level + 1}
                    </span>
                    <span>{stats.xpToNext} XP to go</span>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-foreground/10 sm:h-2"
                    role="progressbar"
                    aria-valuenow={Math.max(0, Math.min(100, 100 - stats.xpToNext))}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-linear-to-r from-emerald-400 via-cyan-300 to-emerald-400"
                      style={{ width: `${Math.max(0, Math.min(100, 100 - stats.xpToNext))}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <StudentDelight className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">{children}</StudentDelight>
          </div>
        </main>
      </div>

      <StudentNav permissions={identity.permissions} showKg={showKg} variant="bottom" />
    </div>
  );
}
