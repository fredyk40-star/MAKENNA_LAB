"use client";

import { useEffect } from "react";

/** Speaks a warm welcome with the learner's name on their first dashboard visit. */
export function ChildWelcomeVoice({ childId, firstName }: { childId: string; firstName: string }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const key = `makenna:welcomed:${childId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Storage can be unavailable in private modes; still greet once per load.
    }

    let cancelled = false;
    let timer = 0;

    const speak = () => {
      if (cancelled) return;
      const utterance = new SpeechSynthesisUtterance(`Welcome, ${firstName}! Let's learn something new today.`);
      utterance.lang = "en-US";
      utterance.rate = 0.95;
      utterance.pitch = 1.05;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      window.removeEventListener("pointerdown", speak);
      window.removeEventListener("keydown", speak);
    };

    timer = window.setTimeout(speak, 700);
    // Some browsers block speech until the first interaction; greet then if needed.
    window.addEventListener("pointerdown", speak, { once: true });
    window.addEventListener("keydown", speak, { once: true });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", speak);
      window.removeEventListener("keydown", speak);
    };
  }, [childId, firstName]);

  return null;
}
