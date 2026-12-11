"use client";

import { playSound } from "@/lib/pwa/sound";

export type StudentSoundName = "tap" | "success" | "notify" | "error";

const STORAGE_KEY = "makenna.student.sfx";
/** Fired on window whenever the learner turns sound on or off. */
export const STUDENT_SOUND_EVENT = "makenna:student-sound-preference";

let muted = false;
let loaded = false;

function loadPreference(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    muted = window.localStorage.getItem(STORAGE_KEY) === "muted";
  } catch {
    muted = false;
  }
}

export function isStudentSoundMuted(): boolean {
  loadPreference();
  return muted;
}

export function setStudentSoundMuted(next: boolean): void {
  loadPreference();
  muted = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "muted" : "on");
  } catch {
    // Private mode or storage disabled: the toggle still works for this visit.
  }
  window.dispatchEvent(new CustomEvent(STUDENT_SOUND_EVENT, { detail: { muted: next } }));
}

/** Subscribe/snapshot helpers so React components can read the mute preference. */
export function subscribeStudentSound(listener: () => void): () => void {
  window.addEventListener(STUDENT_SOUND_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(STUDENT_SOUND_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function getStudentSoundSnapshot(): boolean {
  return isStudentSoundMuted();
}

export function getStudentSoundServerSnapshot(): boolean {
  return false;
}

/** Plays a short UI tone unless the learner muted the portal's sound effects. */
export function playStudentSound(name: StudentSoundName = "tap"): void {
  if (isStudentSoundMuted()) return;
  playSound(name);
}
