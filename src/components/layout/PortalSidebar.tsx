"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Collapsed state for the portal rail. Navs read this to drop their labels and
 * keep only icons, so the toggle does not need every nav to own the state.
 *
 * The value lives in a tiny external store so the initial read of localStorage
 * happens without a setState-in-effect and without a hydration mismatch.
 */
const COLLAPSE_STORAGE_KEY = "makenna:rail-collapsed";

let cachedCollapsed: boolean | null = null;
const listeners = new Set<() => void>();

function readCollapsed(): boolean {
  if (cachedCollapsed === null) {
    try {
      cachedCollapsed = window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1";
    } catch {
      cachedCollapsed = false;
    }
  }
  return cachedCollapsed;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCollapsedStored(next: boolean) {
  cachedCollapsed = next;
  try {
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
  } catch {
    // Persistence is best-effort; the rail still collapses for this session.
  }
  for (const listener of listeners) listener();
}

const RailCollapseContext = createContext(false);

export function useRailCollapsed() {
  return useContext(RailCollapseContext);
}

/**
 * Shared sticky navigation rail for the portals.
 *
 * Visible from `md` up so tablets get a persistent sidebar rather than a
 * disclosure or a horizontal strip; phones keep their bottom bar. The sticky
 * offset accounts for the fixed header plus the iOS safe-area inset, so the
 * rail never slides underneath the header on notched devices.
 *
 * On desktop the rail fills the space from under the header to the bottom of
 * the viewport, with the links at the top and an optional `footer` pinned to
 * the bottom, so navigating never lands on a half-scrolled rail.
 *
 * On desktop the rail can collapse to an icon strip; the choice is remembered
 * in localStorage.
 */
export function PortalSidebar({
  label,
  children,
  footer,
  className,
}: {
  label?: string;
  children: ReactNode;
  /** Pinned to the bottom of the rail (theme picker, account, etc.). */
  footer?: ReactNode;
  className?: string;
}) {
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);

  return (
    <aside
      className={cn("hidden shrink-0 md:block", collapsed ? "w-16" : "w-56 lg:w-60", className)}
    >
      <div className="sticky top-[calc(var(--makenna-safe-top)+var(--header-height)+1rem)] flex h-[calc(100dvh-var(--makenna-safe-top)-var(--header-height)-2rem)] flex-col overflow-hidden rounded-3xl border border-foreground/15 bg-card/90 p-3 shadow-2xl shadow-black/20 backdrop-blur-xl lg:p-4">
        <div className={cn("mb-3 flex shrink-0 items-center gap-1 px-2", collapsed && "justify-center px-0")}>
          {label && !collapsed ? (
            <p className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/35">
              {label}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setCollapsedStored(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/40 transition hover:bg-foreground/10 hover:text-foreground"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden />
            )}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <RailCollapseContext.Provider value={collapsed}>{children}</RailCollapseContext.Provider>
        </div>
        {footer ? (
          <div className="mt-3 shrink-0 border-t border-foreground/10 pt-3">{footer}</div>
        ) : null}
      </div>
    </aside>
  );
}

/**
 * Labelled group of rail links. When the rail is collapsed the heading becomes
 * a short divider so the grouping still reads as separation.
 */
export function RailSection({ label, children }: { label: string; children: ReactNode }) {
  const collapsed = useRailCollapsed();

  return (
    <div className="mb-4 last:mb-0">
      {collapsed ? (
        <div aria-hidden className="mx-auto mb-2 h-px w-6 bg-foreground/15" />
      ) : (
        <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/35">
          {label}
        </p>
      )}
      <div className="space-y-1">{children}</div>
    </div>
  );
}
