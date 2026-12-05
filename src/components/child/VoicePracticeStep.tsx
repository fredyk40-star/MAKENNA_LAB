"use client";

import { useEffect, useRef, useState } from "react";

import {
  speechRecognitionErrorMessage,
  useSpeechRecognition,
} from "@/hooks/use-speech-recognition";
import { normalizeMasteryAnswer } from "@/lib/child/letter-mastery";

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
  const completedRef = useRef(false);
  const activeIndexRef = useRef<number | null>(null);
  const [verified, setVerified] = useState<Record<number, string | "adult">>({});
  const verifiedRef = useRef(verified);
  const [localError, setLocalError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const {
    supported,
    listening,
    transcript,
    interimTranscript,
    error,
    start,
    reset,
  } = useSpeechRecognition({
    language,
    onResult: (spoken) => {
      const index = activeIndexRef.current;
      if (index === null) return;

      if (normalizeMasteryAnswer(spoken) !== normalizeMasteryAnswer(prompts[index]!.expected)) {
        setLocalError("I heard something different. Listen to the example and try again.");
        return;
      }

      setLocalError(null);
      activeIndexRef.current = null;
      setActiveIndex(null);
      const next = { ...verifiedRef.current, [index]: spoken };
      verifiedRef.current = next;
      setVerified(next);
      void finishIfReady(next);
    },
  });

  useEffect(() => {
    verifiedRef.current = verified;
  }, [verified]);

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
    if (!supported) return;
    activeIndexRef.current = index;
    setActiveIndex(index);
    setLocalError(null);
    reset();
    start();
  }

  function confirmWithAdult(index: number) {
    const next = { ...verifiedRef.current, [index]: "adult" as const };
    verifiedRef.current = next;
    setVerified(next);
    void finishIfReady(next);
  }

  const adultCanConfirm = !supported || Boolean(error);
  const message = localError ?? (error ? speechRecognitionErrorMessage(error) : null);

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
                  aria-pressed={listening && activeIndex === index}
                  className="min-h-11 rounded-full bg-primary px-4 font-bold text-white"
                >
                  {listening && activeIndex === index ? "Listening…" : "Tap to say it"}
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
      {listening && interimTranscript && (
        <p className="text-sm text-foreground/65" role="status">
          I am hearing: “{interimTranscript}…”
        </p>
      )}
      {transcript && <p className="text-sm text-foreground/65" role="status">I heard: “{transcript}”</p>}
      {message && <p className="text-sm font-semibold text-amber-700" role="alert">{message}</p>}
    </div>
  );
}
