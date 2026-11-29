"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { speechLocale } from "@/lib/learning/language";

/**
 * On-device read-aloud. Uses the Web Speech API so it works offline and needs
 * no audio hosting or network call. Unsupported browsers simply hide the
 * control. Long text is spoken as one utterance; stopping is immediate.
 */

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function useReadAloud(language: unknown) {
  // `useSyncExternalStore` gives the server a stable `false` snapshot while the
  // browser reports its real capability, avoiding a hydration mismatch and a
  // setState-in-effect cascade.
  const supported = useSyncExternalStore(
    () => () => undefined,
    () => isSpeechSupported(),
    () => false,
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    return () => {
      if (isSpeechSupported()) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    if (!isSpeechSupported()) return;
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    (id: string, text: string) => {
      if (!isSpeechSupported()) return;
      const trimmed = text.replace(/\s+/g, " ").trim();
      if (!trimmed) return;

      if (speakingId === id) {
        stop();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(trimmed.slice(0, 4000));
      utterance.lang = speechLocale(language);
      utterance.rate = 0.92;
      utterance.pitch = 1.02;
      utterance.onend = () => setSpeakingId((current) => (current === id ? null : current));
      utterance.onerror = () => setSpeakingId((current) => (current === id ? null : current));
      utteranceRef.current = utterance;
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [language, speakingId, stop],
  );

  return { supported, speakingId, speak, stop };
}
