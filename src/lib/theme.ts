/** Theme names defined in `globals.css`. `ember` is the brand default. */
export type ThemeName = "ember" | "light" | "dark";

/** Storage key shared by the toggle and the pre-paint script in the root layout. */
export const THEME_STORAGE_KEY = "makenna-theme";

export function isThemeName(value: string | null): value is ThemeName {
  return value === "ember" || value === "light" || value === "dark";
}

/**
 * Inline script for the root layout `<head>`. It runs while the browser parses
 * the HTML, so the stored theme is on `<html>` before the first paint and a
 * visitor who picked dark mode never sees the light theme flash.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="ember"||t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}})()`;
