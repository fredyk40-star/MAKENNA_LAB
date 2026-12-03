"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { normalizeMasteryAnswer } from "@/lib/child/letter-mastery";
import { speechLocale } from "@/lib/learning/language";

type SpeechAlternative = { transcript: string };
type SpeechResult = { isFinal: boolean; 0: SpeechAlternative };
type SpeechEvent = { resultIndex: number; results: { length: number; [index: number]: SpeechResult } };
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

function subscribeSpeechSupport() {
  return () => {};
}

function getSpeechSupportSnapshot() {
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return Boolean(scope.SpeechRecognition ?? scope.webkitSpeechRecognition);
}

export type VoiceVerification = {
  transcripts: string[];
  adultConfirmed: boolean;
};

export function VoicePracticeStep({
  prompts,
  language = "en-GB",
  onVerified,
}: {
  prompts: readonly { label: string; expected: string }[];
  language?: string;
  onVerified: (verification: VoiceVerification) => Promise<boolean>;
}) {
  const recognitionRef = useRef<Recognition | null>(null);
  const completedRef = useRef(false);
  const supported = useSyncExternalStore(subscribeSpeechSupport, getSpeechSupportSnapshot, () => false);
  const [listeningIndex, setListeningIndex] = useState<number | null>(null);
  const [verified, setVerified] = useState<Record<number, string | "adult">>({});
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  async function finishIfReady(next: Record<number, string | "adult">) {
    if (completedRef.current || prompts.some((_, index) => !next[index])) return;
    completedRef.current = true;
    const adultConfirmed = Object.values(next).some((item) => item === "adult");
    const transcripts = prompts.map((_, index) => {
      const value = next[index];
      return typeof value === "string" ? value : "";
    });
    if (!(await onVerified({ transcripts, adultConfirmed }))) completedRef.current = false;
  }

  function listen(index: number) {
    const scope = window as unknown as {
      SpeechRecognition?: RecognitionConstructor;
      webkitSpeechRecognition?: RecognitionConstructor;
    };
    const Constructor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Constructor) return;

    recognitionRef.current?.abort();
    setError(null);
    setHeard(null);
    setListeningIndex(index);
    const recognition = new Constructor();
    recognition.lang = speechLocale(language);
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length }, (_, resultIndex) => {
        const result = event.results[resultIndex];
        return result?.isFinal ? result[0]?.transcript ?? "" : "";
      }).join(" ").trim();
      if (!transcript) return;
      setHeard(transcript);
      if (normalizeMasteryAnswer(transcript) !== normalizeMasteryAnswer(prompts[index]!.expected)) {
        setError("I heard something different. Listen to the example and try again.");
        return;
      }

      setError(null);
      const next = { ...verified, [index]: transcript };
      setVerified(next);
      void finishIfReady(next);
    };
    recognition.onerror = (event) => {
      setListeningIndex(null);
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access was not allowed. An adult can confirm after hearing you say it."
          : "Speech recognition is unavailable right now. An adult can confirm after hearing you say it.",
      );
    };
    recognition.onend = () => setListeningIndex(null);
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListeningIndex(null);
      setError("The microphone could not start. An adult can confirm after hearing you say it.");
    }
  }

  function confirmWithAdult(index: number) {
    const next = { ...verified, [index]: "adult" as const };
    setVerified(next);
    void finishIfReady(next);
  }

  const adultCanConfirm = !supported || Boolean(error);

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-sm text-sky-100">
        Say each word aloud. If recognition is available, it checks the word you said. Makenna does not store audio;
        speech processing is provided by your browser.
      </p>
      {prompts.map((prompt, index) => (
        <div key={`${index}-${prompt.expected}`} className="rounded-2xl border border-card-border bg-background/70 p-4">
          <p className="font-semibold text-foreground">{prompt.label}</p>
          <p className="mt-1 text-lg text-primary">{prompt.expected}</p>
          {verified[index] ? (
            <p className="mt-2 text-sm font-semibold text-emerald-700" role="status">
              {verified[index] === "adult" ? "Adult confirmed" : "Word recognised"}
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {supported && (
                <button
                  type="button"
                  onClick={() => listen(index)}
                  aria-pressed={listeningIndex === index}
                  className="min-h-11 rounded-full bg-primary px-4 font-bold text-white"
                >
                  {listeningIndex === index ? "Listening…" : "Tap to say it"}
                </button>
              )}
              {adultCanConfirm && (
                <button
                  type="button"
                  onClick={() => confirmWithAdult(index)}
                  className="min-h-11 rounded-full border border-card-border px-4 font-semibold text-foreground"
                >
                  Adult: I heard it
                </button>
              )}
            </div>
          )}
        </div>
      ))}
      {heard && <p className="text-sm text-foreground/65" role="status">I heard: “{heard}”</p>}
      {error && <p className="text-sm font-semibold text-amber-700" role="alert">{error}</p>}
    </div>
  );
}
