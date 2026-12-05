/**
 * Local-only speech preferences shared by every read-aloud control.
 *
 * The app already stores the sound-effects mute flag on the device; speech
 * follows the same pattern so a child or adult can turn voice guidance off
 * once and keep it off offline, with no account change or network call.
 */

export type SpeechRate = "slow" | "normal" | "fast";

export type SpeechPreferences = {
  enabled: boolean;
  rate: SpeechRate;
};

const STORAGE_KEY = "makenna:speech:v1";
const CHANGE_EVENT = "makenna-speech-change";

const RATE_MULTIPLIER: Record<SpeechRate, number> = {
  slow: 0.85,
  normal: 1,
  fast: 1.15,
};

export const SPEECH_RATE_OPTIONS: ReadonlyArray<{ id: SpeechRate; label: string }> = [
  { id: "slow", label: "Slow" },
  { id: "normal", label: "Normal" },
  { id: "fast", label: "Fast" },
];

export const DEFAULT_SPEECH_PREFERENCES: SpeechPreferences = { enabled: true, rate: "normal" };

export function isSpeechRate(value: unknown): value is SpeechRate {
  return value === "slow" || value === "normal" || value === "fast";
}

/** Scales a component's preferred speaking rate by the child's choice. */
export function applySpeechRate(baseRate: number, rate: unknown): number {
  const multiplier = RATE_MULTIPLIER[isSpeechRate(rate) ? rate : "normal"];
  return Math.min(1.6, Math.max(0.5, baseRate * multiplier));
}

function readPreferences(): SpeechPreferences {
  if (typeof window === "undefined") return DEFAULT_SPEECH_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SPEECH_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<SpeechPreferences>;
    return {
      enabled: parsed.enabled !== false,
      rate: isSpeechRate(parsed.rate) ? parsed.rate : "normal",
    };
  } catch {
    return DEFAULT_SPEECH_PREFERENCES;
  }
}

let cached: SpeechPreferences | null = null;

/** Stable snapshot for `useSyncExternalStore` and the speech engine. */
export function getSpeechPreferencesSnapshot(): SpeechPreferences {
  if (!cached) cached = readPreferences();
  return cached;
}

export function getServerSpeechPreferencesSnapshot(): SpeechPreferences {
  return DEFAULT_SPEECH_PREFERENCES;
}

export function saveSpeechPreferences(patch: Partial<SpeechPreferences>): SpeechPreferences {
  const current = getSpeechPreferencesSnapshot();
  const next: SpeechPreferences = {
    enabled: patch.enabled === undefined ? current.enabled : patch.enabled === true,
    rate: isSpeechRate(patch.rate) ? patch.rate : current.rate,
  };
  cached = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be unavailable in private modes; keep the in-memory value.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return next;
}

export function subscribeSpeechPreferences(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onChange = () => {
    cached = readPreferences();
    callback();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function isSpeechEnabled(): boolean {
  return getSpeechPreferencesSnapshot().enabled;
}
