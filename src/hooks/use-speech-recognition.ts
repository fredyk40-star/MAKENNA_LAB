"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { speechLocale } from "@/lib/learning/language";

/**
 * Shared Web Speech recognition for speaking practice.
 *
 * Transcripts stay in component memory: this hook never records audio, stores
 * a transcript or calls the server. Browsers that lack recognition simply
 * report `supported: false`, and the activities keep their adult/manual
 * fallback. Recognition itself may be processed by the browser vendor.
 */

type SpeechAlternative = { transcript: string };
type SpeechResult = { isFinal: boolean; 0: SpeechAlternative };
type SpeechEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
};
type SpeechErrorEvent = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
};
type RecognitionConstructor = new () => Recognition;

export type SpeechRecognitionErrorKind =
  | "not-allowed"
  | "no-speech"
  | "network"
  | "unsupported"
  | "unknown";

export type UseSpeechRecognitionOptions = {
  /** A language code from the app's language list, or a BCP-47 locale. */
  language: unknown;
  /** How long to wait for a final transcript before giving up. */
  timeoutMs?: number;
  onResult?: (transcript: string) => void;
};

function subscribeSupport() {
  return () => undefined;
}

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

function getSupportSnapshot(): boolean {
  return Boolean(getRecognitionConstructor());
}

function mapError(code: string): SpeechRecognitionErrorKind {
  if (code === "not-allowed" || code === "service-not-allowed") return "not-allowed";
  if (code === "no-speech") return "no-speech";
  if (code === "network") return "network";
  return "unknown";
}

const MESSAGES: Record<SpeechRecognitionErrorKind, string> = {
  "not-allowed":
    "The microphone is blocked. You can still say it aloud and use the button below.",
  "no-speech": "I did not hear words yet. Move a little closer and try again.",
  network: "Listening needs a connection right now. You can still say it aloud.",
  unsupported: "This browser cannot listen for speech. Say it aloud, then use the button below.",
  unknown: "Listening is not working right now. You can still say it aloud and use the button below.",
};

export function speechRecognitionErrorMessage(kind: SpeechRecognitionErrorKind): string {
  return MESSAGES[kind];
}

export function useSpeechRecognition({
  language,
  timeoutMs = 9000,
  onResult,
}: UseSpeechRecognitionOptions) {
  const supported = useSyncExternalStore(subscribeSupport, getSupportSnapshot, () => false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<SpeechRecognitionErrorKind | null>(null);

  const recognitionRef = useRef<Recognition | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const gotResultRef = useRef(false);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    setListening(false);
    setInterimTranscript("");
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Already ended.
      }
    }
  }, [clearTimer]);

  const reset = useCallback(() => {
    stop();
    setTranscript("");
    setInterimTranscript("");
    setError(null);
  }, [stop]);

  const start = useCallback(() => {
    const Constructor = getRecognitionConstructor();
    if (!Constructor) {
      setError("unsupported");
      return;
    }

    stop();
    setTranscript("");
    setInterimTranscript("");
    setError(null);
    gotResultRef.current = false;

    const recognition = new Constructor();
    recognition.lang = speechLocale(language);
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let position = event.resultIndex; position < event.results.length; position += 1) {
        const result = event.results[position];
        const spoken = result?.[0]?.transcript ?? "";
        if (result?.isFinal) finalText += spoken;
        else interimText += spoken;
      }

      if (interimText.trim()) setInterimTranscript(interimText.trim());
      const spoken = finalText.trim();
      if (!spoken) return;

      gotResultRef.current = true;
      clearTimer();
      setTranscript(spoken);
      setInterimTranscript("");
      onResultRef.current?.(spoken);
    };

    recognition.onerror = (event) => {
      clearTimer();
      setListening(false);
      setInterimTranscript("");
      setError(mapError(event.error));
    };

    recognition.onend = () => {
      clearTimer();
      recognitionRef.current = null;
      setListening(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError("unknown");
      return;
    }

    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      if (gotResultRef.current) return;
      try {
        recognition.abort();
      } catch {
        // Already ended.
      }
      recognitionRef.current = null;
      setListening(false);
      setInterimTranscript("");
      setError("no-speech");
    }, timeoutMs);
  }, [clearTimer, language, stop, timeoutMs]);

  useEffect(
    () => () => {
      clearTimer();
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        try {
          recognition.abort();
        } catch {
          // Already ended.
        }
      }
    },
    [clearTimer],
  );

  return {
    supported,
    listening,
    transcript,
    interimTranscript,
    error,
    start,
    stop,
    reset,
  };
}
