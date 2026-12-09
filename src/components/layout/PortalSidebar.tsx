import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Shared sticky navigation rail for the portals.
 *
 * Visible from `md` up so tablets get a persistent sidebar rather than a
 * disclosure or a horizontal strip; phones keep their bottom bar. The sticky
 * offset accounts for the fixed header plus the iOS safe-area inset, so the
 * rail never slides underneath the header on notched devices.
 */
export function PortalSidebar({
  label,
  children,
  className,
}: {
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside className={cn("hidden w-56 shrink-0 md:block lg:w-60", className)}>
      <div className="sticky top-[calc(var(--makenna-safe-top)+var(--header-height)+1rem)] max-h-[calc(100dvh-var(--makenna-safe-top)-var(--header-height)-2rem)] overflow-y-auto overscroll-contain rounded-3xl border border-foreground/15 bg-card/90 p-3 shadow-2xl shadow-black/20 backdrop-blur-xl [scrollbar-width:thin] lg:p-4">
        {label ? (
          <p className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/35">
            {label}
          </p>
        ) : null}
        {children}
      </div>
    </aside>
  );
}
