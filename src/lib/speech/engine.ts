import { splitSpeechText } from "./chunking";
import {
  applySpeechRate,
  getSpeechPreferencesSnapshot,
  isSpeechEnabled,
  subscribeSpeechPreferences,
} from "./preferences";
import { pickVoice, resolveSpeechLocale } from "./voices";

/**
 * Shared, app-wide read-aloud engine.
 *
 * One utterance at a time, one source of truth for "what is speaking", and one
 * place that chooses the closest installed device voice. Components subscribe
 * through `useSpeech` instead of each keeping their own copy of the state,
 * which previously let one button show "Stop" while another was talking.
 */

export type SpeechSnapshot = {
  supported: boolean;
  enabled: boolean;
  speakingId: string | null;
};

export type SpeakOptions = {
  /** Identifies the control that started speaking, for its Stop state. */
  id?: string;
  locale?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
};

const SERVER_SNAPSHOT: SpeechSnapshot = { supported: false, enabled: true, speakingId: null };

let snapshot: SpeechSnapshot = SERVER_SNAPSHOT;
let initialised = false;
let voices: SpeechSynthesisVoice[] = [];
let activeId: string | null = null;
let session = 0;
let utteranceRef: SpeechSynthesisUtterance | null = null;
let startTimerRef: number | null = null;
const listeners = new Set<() => void>();

function synth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function refresh(): void {
  const next: SpeechSnapshot = {
    supported: isSpeechSupported(),
    enabled: isSpeechEnabled(),
    speakingId: activeId,
  };
  if (
    next.supported === snapshot.supported &&
    next.enabled === snapshot.enabled &&
    next.speakingId === snapshot.speakingId
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

/** Installed voices; Chrome populates this asynchronously after page load. */
export function getInstalledVoices(): SpeechSynthesisVoice[] {
  const engine = synth();
  if (!engine) return [];
  if (voices.length === 0) {
    try {
      voices = engine.getVoices();
    } catch {
      voices = [];
    }
  }
  return voices;
}

function ensureInitialised(): void {
  if (initialised) return;
  initialised = true;

  const engine = synth();
  if (!engine) {
    refresh();
    return;
  }

  const readVoices = () => {
    try {
      voices = engine.getVoices();
    } catch {
      voices = [];
    }
    refresh();
  };
  engine.addEventListener("voiceschanged", readVoices);
  readVoices();

  subscribeSpeechPreferences(() => {
    if (!isSpeechEnabled()) stopSpeaking();
    refresh();
  });

  refresh();
}

export function getSpeechSnapshot(): SpeechSnapshot {
  ensureInitialised();
  return snapshot;
}

export function getServerSpeechSnapshot(): SpeechSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribeSpeech(callback: () => void): () => void {
  ensureInitialised();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Speaks text and returns whether playback started. Pass the same `id` on the
 * Stop action so one control cannot silence another control's audio.
 */
export function speak(text: string, options: SpeakOptions = {}): boolean {
  const engine = synth();
  if (!engine || !isSpeechSupported() || !isSpeechEnabled()) return false;

  const chunks = splitSpeechText(text);
  if (chunks.length === 0) return false;

  const installed = getInstalledVoices();
  const { locale } = resolveSpeechLocale(options.locale ?? "en-GB", installed);
  const voice = pickVoice(locale, installed);
  if (!voice) return false;

  const replaceActiveSpeech = activeId !== null || engine.speaking || engine.pending;
  if (replaceActiveSpeech) stopSpeaking();
  const currentSession = session;
  const id = options.id ?? text.slice(0, 80);
  activeId = id;
  refresh();

  const rate = applySpeechRate(options.rate ?? 0.9, getSpeechPreferencesSnapshot().rate);
  let index = 0;
  let started = false;

  const clearStartTimer = () => {
    if (startTimerRef === null) return;
    window.clearTimeout(startTimerRef);
    startTimerRef = null;
  };

  const finish = (completed = true) => {
    if (session !== currentSession || activeId !== id) return;
    clearStartTimer();
    utteranceRef = null;
    activeId = null;
    refresh();
    if (completed) options.onEnd?.();
  };

  const speakNext = () => {
    if (session !== currentSession || activeId !== id) return;
    if (index >= chunks.length) {
      finish();
      return;
    }

    const chunk = chunks[index]!;
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = voice.lang;
    utterance.voice = voice as SpeechSynthesisVoice;
    utterance.rate = rate;
    utterance.pitch = options.pitch ?? 1.02;
    utterance.volume = Math.min(1, Math.max(0, options.volume ?? 1));
    utterance.onend = () => {
      clearStartTimer();
      index += 1;
      speakNext();
    };
    utterance.onstart = () => {
      started = true;
      clearStartTimer();
      options.onStart?.();
    };
    utterance.onerror = (event) => {
      if (session !== currentSession) return;
      if (event.error === "interrupted" || event.error === "canceled") {
        finish(false);
        return;
      }
      options.onError?.(event.error || "unknown");
      finish(false);
    };

    // Hold a reference: Chrome can garbage-collect an in-flight utterance and
    // then never fires `onend`.
    utteranceRef = utterance;
    if (index === 0 && !started) {
      startTimerRef = window.setTimeout(() => {
        startTimerRef = null;
        if (session !== currentSession || activeId !== id || started) return;
        options.onError?.("start_timeout");
        finish(false);
      }, 8_000);
    }
    try {
      if (engine.paused) engine.resume();
      engine.speak(utterance);
    } catch {
      options.onError?.("synthesis-failed");
      finish(false);
    }
  };

  if (replaceActiveSpeech) {
    // Some browsers ignore `speak()` issued in the same task as `cancel()`.
    window.setTimeout(() => {
      if (session === currentSession && activeId === id) speakNext();
    }, 0);
  } else {
    // Start synchronously from the user's click; some mobile browsers require
    // speech synthesis to remain within the user-activation task.
    speakNext();
  }

  return true;
}

/** Stops the current utterance, or only if `id` owns it. */
export function stopSpeaking(id?: string): void {
  if (id !== undefined && activeId !== id) return;
  const engine = synth();
  const hasSpeech = activeId !== null || Boolean(engine?.speaking || engine?.pending);
  if (!hasSpeech) return;
  session += 1;
  if (startTimerRef !== null && typeof window !== "undefined") {
    window.clearTimeout(startTimerRef);
    startTimerRef = null;
  }
  if (engine) engine.cancel();
  // Drop the keep-alive reference only after cancelling the utterance.
  if (utteranceRef) utteranceRef = null;
  if (activeId !== null) {
    activeId = null;
    refresh();
  }
}

/** Backwards-compatible one-shot used by games and lesson coaching. */
export function speakText(text: string): boolean {
  return speak(text, { locale: "en-GB", rate: 0.85 });
}
