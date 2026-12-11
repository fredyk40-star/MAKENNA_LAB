import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

import { Navbar } from "@/components/shared/Navbar";
import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { SkipToContent } from "@/components/layout/SkipToContent";
import { ParentAccountBar } from "@/components/parent/ParentAccountBar";
import { ParentNav } from "@/components/parent/ParentNav";
import type { PublicUser } from "@/lib/auth/dto";

/**
 * Shared premium glass frame for every parent-portal page. Server-rendered so
 * no user data is fetched from the browser.
 */
export function ParentShell({
  user,
  eyebrow,
  title,
  description,
  children,
  wide = false,
}: {
  user: PublicUser;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <SkipToContent />
      <div className="no-print">
        <Navbar mode="portal" />
      </div>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative flex flex-1 flex-col items-center px-4 pb-24 pt-[calc(var(--header-height)+var(--makenna-safe-top)+1.5rem)] sm:px-8 sm:pt-32 sm:pb-28 md:pb-20"
      >
        <div aria-hidden className="no-print pointer-events-none absolute left-1/2 top-24 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[130px]" />
        <div aria-hidden className="no-print pointer-events-none absolute right-0 top-64 h-[300px] w-[300px] rounded-full bg-cyan-400/10 blur-[100px]" />

        <div className={`relative flex w-full items-start gap-5 sm:gap-6 ${wide ? "max-w-7xl" : "max-w-6xl"}`}>
          <PortalSidebar label="Family portal" className="no-print">
            <ParentNav />
          </PortalSidebar>
          <div className="min-w-0 flex-1">
            <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600 sm:px-4 sm:text-xs">
                <Sparkles className="size-3.5" aria-hidden /> {eyebrow}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:mt-4 sm:text-4xl">{title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/60 sm:mt-3">{description}</p>
              <div className="mt-4 no-print sm:mt-6">
                <ParentAccountBar user={user} />
              </div>
            </div>

            <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">{children}</div>
          </div>
        </div>
      </main>
      <div className="no-print">
        <ParentNav variant="bottom" />
      </div>
    </div>
  );
}
