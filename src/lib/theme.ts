/** Theme names defined in `globals.css`. `ember` is the brand default. */
export type ThemeName = "ember" | "light" | "dark";

/** Storage key shared by the toggle and the pre-paint script in the root layout. */
export const THEME_STORAGE_KEY = "makenna-theme";

export function isThemeName(value: string | null): value is ThemeName {
  return value === "ember" || value === "light" || value === "dark";
}

export type PortalRole = "parent" | "student" | "developer";

/** Every palette in `globals.css` a signed-in portal can pick from. */
export const PORTAL_THEME_OPTIONS = [
  { id: "ember", label: "Ember", emoji: "🔥", hint: "Warm coral and plum", swatch: "#f64668" },
  { id: "light", label: "Bright Day", emoji: "☀️", hint: "Clean and sunny", swatch: "#fff8f6" },
  { id: "dark", label: "Night Sky", emoji: "🌙", hint: "Cosy low light", swatch: "#1c1d34" },
  { id: "savannah-gold", label: "Savannah", emoji: "🌅", hint: "Golden and warm", swatch: "#fbbf24" },
  { id: "ocean-blue", label: "Ocean", emoji: "🌊", hint: "Calm and cool", swatch: "#38bdf8" },
  { id: "forest-green", label: "Forest", emoji: "🌿", hint: "Fresh and natural", swatch: "#4ade80" },
  { id: "berry-purple", label: "Berry", emoji: "🫐", hint: "Playful and bold", swatch: "#c084fc" },
] as const;

export type PortalThemeId = (typeof PORTAL_THEME_OPTIONS)[number]["id"];

export const PORTAL_THEME_IDS: readonly string[] = PORTAL_THEME_OPTIONS.map((theme) => theme.id);

export function isPortalThemeId(value: string | null | undefined): value is PortalThemeId {
  return typeof value === "string" && PORTAL_THEME_IDS.includes(value);
}

/** Each portal remembers its own palette, so a shared family device keeps both. */
export function themeStorageKey(role: PortalRole): string {
  return `${THEME_STORAGE_KEY}:${role}`;
}

/**
 * Inline script for the root layout `<head>`. It runs while the browser parses
 * the HTML, so the stored theme is on `<html>` before the first paint and a
 * visitor who picked dark mode never sees the light theme flash. Portal roles
 * (parent, student, developer) read their own stored palette, falling back to
 * the shared choice made on the public site.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=location.pathname;var r=null;if(/^\\/(parent|student|developer)(\\/|$)/.test(p)){r=p.split("/")[1]}var t=null;if(r){t=localStorage.getItem("${THEME_STORAGE_KEY}:"+r)}if(!t){t=localStorage.getItem("${THEME_STORAGE_KEY}")}var ok=["ember","light","dark","savannah-gold","ocean-blue","forest-green","berry-purple"];if(ok.indexOf(t)>-1){document.documentElement.setAttribute("data-theme",t)}}catch(e){}})()`;
