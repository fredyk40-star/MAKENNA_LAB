import { Suspense, type ReactNode } from "react";
import { Sparkles } from "lucide-react";

import { StudentNav } from "@/components/student/StudentNav";
import { StudentTopBar } from "@/components/student/StudentTopBar";
import { StudentSupportChatWidget } from "@/components/student/StudentSupportChatWidget";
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
  children,
  wide = false,
}: {
  identity: StudentIdentity;
  eyebrow: string;
  title: string;
  description: string;
  stats?: { level: number; xpTotal: number; stars: number } | null;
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
    <div className={`min-h-screen pt-[var(--makenna-safe-top)] text-foreground ${customized ? "bg-[#081426]" : "bg-background"}`}>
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

      <div className="relative mx-auto flex w-full max-w-[1600px] pt-16">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-foreground/10 bg-white/[0.02] p-4 lg:block">
          <p className="mb-5 px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/35">
            My learning
          </p>
          <StudentNav permissions={identity.permissions} showKg={showKg} />
          <div className={`mt-6 rounded-2xl border p-4 ${tone.cardAccent}`}>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="size-3.5" aria-hidden /> {identity.ageGroup.name}
            </p>
            <p className="mt-2 text-xs leading-relaxed opacity-80">{tone.tagline}</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-28 pt-7 sm:px-7 md:pb-14 lg:px-10">
          <div className={wide ? "mx-auto w-full max-w-6xl" : "mx-auto w-full max-w-5xl"}>
            <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                <Sparkles className="size-3.5" aria-hidden /> {eyebrow}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/60">{description}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {tone.focus.map((focus) => (
                  <span key={focus} className="rounded-full border border-foreground/10 bg-foreground/5 px-3 py-1 text-[11px] text-foreground/55">
                    {focus}
                  </span>
                ))}
              </div>
              <div className="mt-5">
                <StudentNav permissions={identity.permissions} showKg={showKg} variant="collapsible" />
              </div>
            </div>

            <div className="mt-6 space-y-6">{children}</div>
          </div>
        </main>
      </div>

      <StudentNav permissions={identity.permissions} showKg={showKg} variant="bottom" />
      <Suspense fallback={null}>
        <StudentSupportChatWidget studentName={identity.firstName} />
      </Suspense>
    </div>
  );
}
