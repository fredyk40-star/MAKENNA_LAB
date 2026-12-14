import type { ReactNode } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

import { DeveloperAccountBar } from "@/components/developer/DeveloperAccountBar";
import { DeveloperNav } from "@/components/developer/DeveloperNav";
import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { SkipToContent } from "@/components/layout/SkipToContent";
import { Navbar } from "@/components/shared/Navbar";
import { PortalThemePicker } from "@/components/shared/PortalThemePicker";
import type { DeveloperUser } from "@/lib/developer/dto";

/**
 * Shared glass frame for every developer-portal page. User data is passed from
 * a server component; no hashes, tokens or secrets cross this boundary.
 */
export function DeveloperShell({
  user,
  eyebrow,
  title,
  description,
  children,
}: {
  user: DeveloperUser;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <SkipToContent />
      <Navbar mode="portal" />
      <main
        id="main-content"
        tabIndex={-1}
        className="relative flex flex-1 flex-col items-center px-4 pb-28 pt-24 sm:px-6 lg:px-8 md:pb-12 lg:pt-28"
      >
        <div aria-hidden className="pointer-events-none absolute left-1/4 top-20 h-[420px] w-[720px] rounded-full bg-emerald-500/10 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute right-0 top-72 h-[320px] w-[320px] rounded-full bg-indigo-500/10 blur-[120px]" />

        <div className="relative flex w-full max-w-[1500px] gap-6">
          <PortalSidebar
            footer={
              <div className="flex items-center justify-between rounded-2xl border border-foreground/10 bg-foreground/5 px-3 py-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground/55">Theme</span>
                <PortalThemePicker role="developer" />
              </div>
            }
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-600">
              <ShieldCheck className="size-3" aria-hidden /> Super admin
            </span>
            <div className="mt-4">
              <DeveloperNav />
            </div>
          </PortalSidebar>

          <section className="relative z-0 min-w-0 flex-1">
            <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600">
                <Sparkles className="size-3" aria-hidden /> {eyebrow}
              </span>
              <h1 className="mt-3 text-xl font-bold tracking-tight sm:mt-4 sm:text-3xl">{title}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/60">{description}</p>
              <div className="mt-4 sm:mt-5">
                <DeveloperAccountBar user={user} />
              </div>
            </div>
            <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">{children}</div>
          </section>
        </div>
      </main>

      <DeveloperNav variant="bottom" />
    </div>
  );
}
