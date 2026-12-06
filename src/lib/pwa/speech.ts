"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { speechLocale } from "@/lib/learning/language";
import { getInstalledVoices, isSpeechSupported, type SpeakOptions } from "@/lib/speech/engine";
import { resolveSpeechLocale } from "@/lib/speech/voices";
import { useSpeech } from "@/hooks/use-speech";

/**
 * On-device read-aloud. Uses the Web Speech API so it works offline and needs
 * no app audio hosting or network call. Only local device voices are eligible.
 * Unsupported browsers (or children who have turned voice guidance off)
 * simply hide the control. Long text is queued in short utterances by the
 * shared engine, which picks the closest installed local voice.
 */

export { isSpeechSupported };

export function useReadAloud(language: unknown) {
  const { supported, enabled, speakingId, speak: speakWithEngine, stop } = useSpeech();
  const lastIdRef = useRef<string | null>(null);
  const locale = speechLocale(language);
  const [voiceFallback, setVoiceFallback] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [voicesReady, setVoicesReady] = useState(false);

  // Warn only after voices have loaded, so the note never flashes on devices
  // that do have the requested language.
  useEffect(() => {
    if (!isSpeechSupported()) return;
    const update = (eventReceived = false) => {
      const voices = getInstalledVoices();
      const resolution = resolveSpeechLocale(locale, voices);
      setVoiceFallback(resolution.usedFallback);
      setVoiceAvailable(resolution.available);
      if (eventReceived || voices.length > 0) setVoicesReady(true);
    };
    update();
    const engine = window.speechSynthesis;
    const onVoicesChanged = () => update(true);
    engine.addEventListener("voiceschanged", onVoicesChanged);
    return () => engine.removeEventListener("voiceschanged", onVoicesChanged);
  }, [locale]);

  const speak = useCallback(
    (id: string, text: string, options: Omit<SpeakOptions, "id" | "locale"> = {}) => {
      lastIdRef.current = id;
      return speakWithEngine(id, text, { ...options, locale });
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

  return {
    supported: supported && enabled,
    enabled,
    speakingId,
    voiceFallback,
    voiceAvailable,
    voicesReady,
    speak,
    stop,
  };
}
