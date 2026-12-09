import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SkipToContent } from "@/components/layout/SkipToContent";
import { Navbar } from "@/components/shared/Navbar";

type PortalShellProps = {
  children: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  /** Optional persistent navigation rail rendered beside the content from `md` up. */
  rail?: ReactNode;
  /** Keeps `actions` (typically portal navigation) pinned under the header. */
  stickyActions?: boolean;
  maxWidth?: "5xl" | "6xl" | "7xl";
  navMode?: "default" | "portal";
};

const maxWidthClass = {
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
};

/**
 * Unified portal frame (Phase 11). Provides consistent nav, hero header and content spacing.
 * Existing portal-specific shells can compose this to avoid duplicated layout markup.
 */
export function PortalShell({
  children,
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  rail,
  stickyActions = false,
  maxWidth = "6xl",
  navMode = "portal",
}: PortalShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <SkipToContent />
      <Navbar mode={navMode} />
      <main
        id="main-content"
        tabIndex={-1}
        className="relative flex flex-1 flex-col items-center px-5 pb-24 pt-28 sm:px-8 sm:pt-32"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[130px]"
        />
        <div className={`relative flex w-full items-start justify-center gap-6 ${maxWidthClass[maxWidth]}`}>
          {rail}
          <section className="min-w-0 flex-1">
          {actions && stickyActions ? (
            <div className="sticky top-[calc(var(--makenna-safe-top)+var(--header-height))] z-30 mb-5">
              {actions}
            </div>
          ) : null}
          <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              {Icon ? <Icon className="size-3.5" aria-hidden /> : null} {eyebrow}
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/60">{description}</p>
            {actions && !stickyActions ? <div className="mt-6">{actions}</div> : null}
          </div>
          <div className="mt-6 space-y-6">{children}</div>
          </section>
        </div>
      </main>
    </div>
  );
}
