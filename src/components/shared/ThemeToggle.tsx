"use client";

import { useCallback, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { Moon, Sun } from "lucide-react";

import { isThemeName, THEME_STORAGE_KEY, type ThemeName } from "@/lib/theme";

type ToggleTheme = Extract<ThemeName, "dark" | "light">;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ToggleTheme {
  if (typeof window === "undefined") return "light";
  return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
}

function getServerSnapshot(): ToggleTheme {
  return "light";
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

/**
 * Brand theme toggle. Switches the document theme attribute with a smooth
 * icon transition and persists the choice for the visitor.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    // Re-apply before paint: the root layout script already did this on the
    // initial document, but React's Strict Mode dev remount resets <html>.
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeName(stored)) {
      document.documentElement.dataset.theme = stored;
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ToggleTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    emitChange();
  }, [theme]);

  if (!mounted) {
    // Stable placeholder on server and first client render to avoid hydration mismatch.
    return (
      <button
        type="button"
        className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground backdrop-blur-md transition-colors duration-300 ${className ?? ""}`}
        aria-label="Toggle theme"
        disabled
      >
        <Moon className="h-5 w-5" aria-hidden />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground backdrop-blur-md transition-colors duration-300 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-peach ${className ?? ""}`}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={theme === "light"}
      title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      <motion.span
        key={theme}
        initial={{ opacity: 0, scale: 0.4, rotate: -70 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex items-center justify-center"
      >
        {theme === "dark" ? <Moon className="h-5 w-5" aria-hidden /> : <Sun className="h-5 w-5" aria-hidden />}
      </motion.span>
    </button>
  );
}
