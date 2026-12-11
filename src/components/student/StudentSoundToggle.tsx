"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";

import {
  getStudentSoundServerSnapshot,
  getStudentSoundSnapshot,
  playStudentSound,
  setStudentSoundMuted,
  subscribeStudentSound,
} from "@/lib/student/sound";

/** Small speaker switch so learners can silence the portal's tap and win sounds. */
export function StudentSoundToggle({ className = "" }: { className?: string }) {
  const muted = useSyncExternalStore(
    subscribeStudentSound,
    getStudentSoundSnapshot,
    getStudentSoundServerSnapshot,
  );

  function toggle() {
    const next = !muted;
    setStudentSoundMuted(next);
    if (!next) playStudentSound("tap");
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={!muted}
      aria-label={muted ? "Turn on sound effects" : "Mute sound effects"}
      title={muted ? "Turn sound on" : "Mute sound"}
      className={`inline-flex size-9 items-center justify-center rounded-full border border-foreground/15 text-foreground/70 transition hover:scale-105 hover:bg-foreground/10 hover:text-foreground active:scale-90 ${className}`}
    >
      {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
    </button>
  );
}
