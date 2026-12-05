"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  getServerSpeechSnapshot,
  getSpeechSnapshot,
  speak as speakWithEngine,
  stopSpeaking,
  subscribeSpeech,
  type SpeakOptions,
} from "@/lib/speech/engine";

export type UseSpeechResult = {
  supported: boolean;
  enabled: boolean;
  speakingId: string | null;
  speak: (id: string, text: string, options?: Omit<SpeakOptions, "id">) => boolean;
  stop: (id?: string) => void;
};

/** Subscribes a component to the app-wide read-aloud state. */
export function useSpeech(): UseSpeechResult {
  const state = useSyncExternalStore(subscribeSpeech, getSpeechSnapshot, getServerSpeechSnapshot);

  const speak = useCallback(
    (id: string, text: string, options: Omit<SpeakOptions, "id"> = {}) =>
      speakWithEngine(text, { ...options, id }),
    [],
  );

  return {
    supported: state.supported,
    enabled: state.enabled,
    speakingId: state.speakingId,
    speak,
    stop: stopSpeaking,
  };
}
