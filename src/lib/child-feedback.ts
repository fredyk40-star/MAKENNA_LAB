"use client";

const SFX_MUTED_KEY = "makenna_child_sfx_muted";
const SFX_EVENT = "makenna-child-sfx-change";

export function isChildSfxMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SFX_MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function setChildSfxMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SFX_MUTED_KEY, muted ? "1" : "0");
    window.dispatchEvent(new Event(SFX_EVENT));
  } catch {
    // Storage may be unavailable in restricted contexts; ignore safely.
  }
}

export function subscribeChildSfx(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SFX_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SFX_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** Plays a soft, offline-safe Web Audio chime and optional gentle vibration. */
export function playChildFeedback(kind: "tap" | "celebrate" = "tap"): void {
  if (typeof window === "undefined" || isChildSfxMuted()) return;

  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "celebrate" ? [15, 30, 20] : 10);
    }
  } catch {
    // Vibration is unsupported or blocked.
  }

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = kind === "celebrate" ? [523.25, 659.25, 783.99] : [587.33];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.07 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.17);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore audio context restrictions before user gesture.
  }
}
