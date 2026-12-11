"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Palette } from "lucide-react";

import {
  isPortalThemeId,
  PORTAL_THEME_OPTIONS,
  themeStorageKey,
  type PortalRole,
  type PortalThemeId,
} from "@/lib/theme";

const CHANGE_EVENT = "makenna-portal-theme-change";
const listeners = new Set<() => void>();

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

/**
 * Portal-only palette picker. Each role (parent, student, developer) stores its
 * own choice locally, so a shared family device keeps everyone's preference.
 */
export function PortalThemePicker({
  role,
  className = "",
  menuPlacement = "down",
}: {
  role: PortalRole;
  className?: string;
  /** Open upward when the trigger sits at the bottom of a sheet. */
  menuPlacement?: "down" | "up";
}) {
  const theme = useSyncExternalStore(
    subscribe,
    () => readTheme(role),
    () => "ember" as PortalThemeId,
  );
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [close, open]);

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

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Change theme. Current theme: ${active.label}`}
        title={`Theme: ${active.label}`}
        className="inline-flex size-10 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground/75 transition hover:bg-foreground/10 hover:text-foreground active:scale-95"
      >
        <Palette className="size-4" aria-hidden />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Choose a theme"
          className={`absolute right-0 z-[60] w-64 overflow-hidden rounded-2xl border border-card-border bg-surface p-2 shadow-2xl shadow-black/25 ${
            menuPlacement === "up" ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Your theme
          </p>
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
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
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
        </div>
      ) : null}
    </div>
  );
}
