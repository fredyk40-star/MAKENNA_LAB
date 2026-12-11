"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { playStudentSound, type StudentSoundName } from "@/lib/student/sound";

const SOUND_NAMES: ReadonlySet<string> = new Set(["tap", "success", "notify", "error"]);

/**
 * Wraps the student page body so every route change slides in, and any element
 * marked with `data-student-sound="tap"` (or another tone) gives a short audio
 * tap on press. One delegated listener keeps it cheap on phones.
 */
export function StudentDelight({ children, className = "" }: { children: ReactNode; className?: string }) {
  const pathname = usePathname();

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("[disabled], [aria-disabled='true']")) return;
      const trigger = target.closest<HTMLElement>("[data-student-sound]");
      if (!trigger) return;
      const name = trigger.dataset.studentSound ?? "tap";
      playStudentSound((SOUND_NAMES.has(name) ? name : "tap") as StudentSoundName);
    }
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <div key={pathname} className={`student-page-enter ${className}`}>
      {children}
    </div>
  );
}
