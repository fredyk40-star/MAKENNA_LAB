"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, Palette, X } from "lucide-react";

import {
  isPortalThemeId,
  PORTAL_THEME_OPTIONS,
  themeStorageKey,
  type PortalRole,
  type PortalThemeId,
} from "@/lib/theme";

const CHANGE_EVENT = "makenna-portal-theme-change";
const listeners = new Set<() => void>();

const MENU_WIDTH = 288;
const VIEWPORT_MARGIN = 12;

type MenuPosition = {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onChange = () => listener();
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(listener);
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readTheme(role: PortalRole): PortalThemeId {
  if (typeof window === "undefined") return "ember";
  try {
    const stored = window.localStorage.getItem(themeStorageKey(role));
    return isPortalThemeId(stored) ? stored : "ember";
  } catch {
    return "ember";
  }
}

function subscribeDesktopViewport(onChange: () => void) {
  const query = window.matchMedia("(min-width: 768px)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True only after hydration, so the portal is never rendered on the server. */
function useMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/**
 * Portal-only palette picker. Each role (parent, student, developer) stores its
 * own choice locally, so a shared family device keeps everyone's preference.
 *
 * The menu always renders through a portal into `document.body`: a popover
 * anchored to the trigger on desktop, and a backdrop sheet on phones. That keeps
 * it out of the narrow sidebar and out of the mobile "More" drawer, where it
 * used to be clipped.
 */
export function PortalThemePicker({
  role,
  className = "",
  menuPlacement = "down",
}: {
  role: PortalRole;
  className?: string;
  /** Preferred side on desktop when there is room; flips automatically. */
  menuPlacement?: "down" | "up";
}) {
  const theme = useSyncExternalStore(
    subscribe,
    () => readTheme(role),
    () => "ember" as PortalThemeId,
  );
  const isDesktop = useSyncExternalStore(subscribeDesktopViewport, () => window.matchMedia("(min-width: 768px)").matches, () => false);
  const mounted = useMounted();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN * 2;
    const spaceAbove = rect.top - VIEWPORT_MARGIN * 2;
    // Estimate for the whole list; the panel still scrolls past its max height.
    const estimatedHeight = 372;
    const preferUp = menuPlacement === "up";
    const openUp = preferUp
      ? spaceAbove >= Math.min(estimatedHeight, spaceBelow) || spaceAbove > spaceBelow
      : spaceBelow < Math.min(estimatedHeight, spaceAbove);

    let left = rect.left;
    if (left + MENU_WIDTH > window.innerWidth - VIEWPORT_MARGIN) {
      left = rect.right - MENU_WIDTH;
    }
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN));

    const maxHeight = Math.max(200, openUp ? spaceAbove : spaceBelow);
    setPosition({
      left,
      maxHeight,
      ...(openUp
        ? { bottom: Math.max(VIEWPORT_MARGIN, window.innerHeight - rect.top + 8) }
        : { top: rect.bottom + 8 }),
    });
  }, [menuPlacement]);

  // Re-anchor the popover when the page scrolls or the window resizes.
  useEffect(() => {
    if (!open || !isDesktop) return;
    const onViewportChange = () => place();
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [isDesktop, open, place]);

  // Dismiss on outside press / Escape, and keep the page still behind the sheet.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);

    const isSheet = window.matchMedia("(max-width: 767px)").matches;
    const previousOverflow = document.body.style.overflow;
    if (isSheet) document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [close, open]);

  const toggle = useCallback(() => {
    if (!open) place();
    setOpen(!open);
  }, [open, place]);

  const choose = useCallback(
    (id: PortalThemeId) => {
      try {
        window.localStorage.setItem(themeStorageKey(role), id);
      } catch {
        // Storage can be unavailable in private modes; still apply this session.
      }
      document.documentElement.dataset.theme = id;
      listeners.forEach((listener) => listener());
      setOpen(false);
    },
    [role],
  );

  const active = PORTAL_THEME_OPTIONS.find((option) => option.id === theme) ?? PORTAL_THEME_OPTIONS[0];

  const options = (
    <div className="mt-1 space-y-0.5">
      {PORTAL_THEME_OPTIONS.map((option) => {
        const selected = option.id === theme;
        return (
          <button
            key={option.id}
            type="button"
            role="menuitemradio"
            aria-checked={selected}
            onClick={() => choose(option.id)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
              selected ? "bg-primary/10 text-foreground" : "text-foreground/80 hover:bg-foreground/5"
            }`}
          >
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full border border-foreground/15 text-sm"
              style={{ backgroundColor: option.swatch }}
            >
              {option.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{option.label}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{option.hint}</span>
            </span>
            {selected ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Change theme. Current theme: ${active.label}`}
        title={`Theme: ${active.label}`}
        className="inline-flex size-10 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground/75 transition hover:bg-foreground/10 hover:text-foreground active:scale-95"
      >
        <Palette className="size-4" aria-hidden />
      </button>

      {mounted && open
        ? createPortal(
            isDesktop ? (
              <div
                ref={panelRef}
                data-portal-theme-picker=""
                role="menu"
                aria-label="Choose a theme"
                style={{ left: position?.left ?? VIEWPORT_MARGIN, top: position?.top, bottom: position?.bottom, maxHeight: position?.maxHeight }}
                className="fixed z-[100] w-72 overflow-y-auto overscroll-contain rounded-2xl border border-card-border bg-surface p-2 shadow-2xl shadow-black/25"
              >
                <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Your theme
                </p>
                {options}
              </div>
            ) : (
              <div data-portal-theme-picker="" className="fixed inset-0 z-[100] md:hidden">
                <button
                  type="button"
                  aria-label="Close theme picker"
                  onClick={close}
                  className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                />
                <div
                  ref={panelRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Choose a theme"
                  className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-card-border bg-surface px-4 pb-[calc(var(--makenna-safe-bottom)+1rem)] pt-3 shadow-2xl shadow-black/40"
                >
                  <div aria-hidden className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-foreground/20" />
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-foreground">Choose a theme</p>
                      <p className="text-[11px] text-muted-foreground">Saved for this device</p>
                    </div>
                    <button
                      type="button"
                      onClick={close}
                      aria-label="Close theme picker"
                      className="inline-flex size-9 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground/70 transition hover:bg-foreground/10"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                  {options}
                </div>
              </div>
            ),
            document.body,
          )
        : null}
    </div>
  );
}
