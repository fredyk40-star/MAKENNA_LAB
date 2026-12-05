"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { speechLocale } from "@/lib/learning/language";
import { getInstalledVoices, isSpeechSupported } from "@/lib/speech/engine";
import { resolveSpeechLocale } from "@/lib/speech/voices";
import { useSpeech } from "@/hooks/use-speech";

/**
 * On-device read-aloud. Uses the Web Speech API so it works offline and needs
 * no audio hosting or network call. Unsupported browsers (or children who have
 * turned voice guidance off) simply hide the control. Long text is queued in
 * short utterances by the shared engine, which also picks the closest installed
 * voice for the child's language.
 */

export { isSpeechSupported };

export function useReadAloud(language: unknown) {
  const { supported, enabled, speakingId, speak: speakWithEngine, stop } = useSpeech();
  const lastIdRef = useRef<string | null>(null);
  const locale = speechLocale(language);
  const [voiceFallback, setVoiceFallback] = useState(false);

  // Warn only after voices have loaded, so the note never flashes on devices
  // that do have the requested language.
  useEffect(() => {
    if (!isSpeechSupported()) return;
    const update = () => {
      const voices = getInstalledVoices();
      setVoiceFallback(voices.length > 0 && resolveSpeechLocale(locale, voices).usedFallback);
    };
    update();
    const engine = window.speechSynthesis;
    engine.addEventListener("voiceschanged", update);
    return () => engine.removeEventListener("voiceschanged", update);
  }, [locale]);

  const speak = useCallback(
    (id: string, text: string) => {
      lastIdRef.current = id;
      return speakWithEngine(id, text, { locale });
    },
    [locale, speakWithEngine],
  );

  // Only stop speech this hook started; a sibling control's audio must keep
  // playing when an unrelated card unmounts.
  useEffect(
    () => () => {
      if (lastIdRef.current) stop(lastIdRef.current);
      lastIdRef.current = null;
    },
    [stop],
  );

  return { supported: supported && enabled, enabled, speakingId, voiceFallback, speak, stop };
}
