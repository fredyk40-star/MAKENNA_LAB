"use client";

import { useEffect } from "react";

import { isSpeechSupported, speak, stopSpeaking } from "@/lib/speech/engine";
import { isSpeechEnabled } from "@/lib/speech/preferences";

/**
 * Speaks a warm welcome with the learner's name on the first dashboard visit.
 *
 * The "already greeted" flag is written only after the greeting finishes, so a
 * blocked or interrupted first attempt can still greet the child next time.
 */
export function ChildWelcomeVoice({ childId, firstName }: { childId: string; firstName: string }) {
  useEffect(() => {
    if (!isSpeechEnabled() || !isSpeechSupported()) return;

    const key = `makenna:welcomed:${childId}`;
    try {
      if (window.localStorage.getItem(key)) return;
    } catch {
      // Storage can be unavailable in private modes; still greet once per load.
    }

    const id = `welcome:${childId}`;
    let cancelled = false;
    let greeted = false;
    let timer = 0;

    const markGreeted = () => {
      greeted = true;
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        // Storage is optional; the in-page flag still prevents repeats.
      }
    };

    const detach = () => {
      window.removeEventListener("pointerdown", attempt);
      window.removeEventListener("keydown", attempt);
    };

    function attempt() {
      if (cancelled || greeted) return;
      window.clearTimeout(timer);
      const started = speak(`Welcome, ${firstName}! Let's learn something new today.`, {
        id,
        locale: "en-GB",
        rate: 0.95,
        pitch: 1.05,
        onEnd: markGreeted,
      });
      if (started) detach();
    }

    timer = window.setTimeout(attempt, 700);
    // Some browsers block speech until the first interaction; greet then if needed.
    window.addEventListener("pointerdown", attempt);
    window.addEventListener("keydown", attempt);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      detach();
      stopSpeaking(id);
    };
  }, [childId, firstName]);

  return null;
}
