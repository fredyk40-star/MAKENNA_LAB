"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Mic, RotateCcw, Square, Volume2 } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import type { KgLevelId } from "@/lib/kg/curriculum";
import {
  evaluateSpokenAttempt,
  type KgPronounceSession,
  type SpeakFeedback,
} from "@/lib/kg/pronounce-speak";
import { useReadAloud } from "@/lib/pwa/speech";
import { AGE_GROUPS } from "@/lib/parent/age";
import { speechLocale, type LanguageCode } from "@/lib/learning/language";
import { personalize } from "@/lib/student/personalization";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 motion-reduce:transition-none";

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
type RecognitionCtor = new () => Recognition;

function subscribeToSpeechSupport(): () => void {
  return () => {};
}

function getSpeechSupport(): boolean {
  if (typeof window === "undefined") return false;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return Boolean(scope.SpeechRecognition ?? scope.webkitSpeechRecognition);
}

const FEEDBACK: Record<SpeakFeedback, string> = {
  match: "That sounded right! Well done.",
  close: "Nearly there. Listen again and try once more.",
  try_again: "Good try. Listen to the word and say it again.",
  no_speech: "I did not hear words yet. Move closer and try again.",
};

/**
 * Practice-only speaking round. Browser speech recognition is optional and
 * advisory; transcripts stay in memory, are never stored or uploaded, and no
 * score, XP, stars, lesson progress or Gemini call is produced.
 */
export function KgPronounceSpeakActivity({
  levelId,
  session,
  language,
  backHref,
}: {
  levelId: KgLevelId;
  session: KgPronounceSession;
  language: LanguageCode;
  backHref: string;
}) {
  const { supported: readAloudSupported, speakingId, speak, stop: stopReading } = useReadAloud(language);
  const tone = personalize(AGE_GROUPS[levelId] ?? AGE_GROUPS.kg2!);
  const recognitionRef = useRef<Recognition | null>(null);
  const stopReadingRef = useRef(stopReading);
  const recognitionSupported = useSyncExternalStore(
    subscribeToSpeechSupport,
    getSpeechSupport,
    () => false,
  );

  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SpeakFeedback | null>(null);
  const [selfReported, setSelfReported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = session.rounds.flatMap((round) =>
    round.items.map((item) => ({ ...item, instruction: round.instruction })),
  );
  const current = steps[index] ?? null;
  const complete = started && index >= steps.length;
  const speaking = speakingId === current?.id;

  useEffect(() => {
    stopReadingRef.current = stopReading;
  }, [stopReading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopReadingRef.current();
    };
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  function listen() {
    const scope = window as unknown as {
      SpeechRecognition?: RecognitionCtor;
      webkitSpeechRecognition?: RecognitionCtor;
    };
    const Ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Ctor || !current) return;

    if (listening) {
      stopListening();
      return;
    }

    stopReading();
    setTranscript(null);
    setFeedback(null);
    setSelfReported(false);
    setError(null);

    const recognition = new Ctor();
    recognition.lang = speechLocale(language);
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      let heard = "";
      for (let position = event.resultIndex; position < event.results.length; position += 1) {
        const result = event.results[position];
        if (result?.isFinal) heard += result[0]?.transcript ?? "";
      }
      const spoken = heard.trim();
      if (!spoken) return;
      setTranscript(spoken);
      setFeedback(evaluateSpokenAttempt(spoken, current.spoken));
    };
    recognition.onerror = (event) => {
      setListening(false);
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "The browser blocked the microphone. You can still say each word aloud and use the fallback button."
          : "Listening is not working right now. You can still say each word aloud and use the fallback button.",
      );
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("The microphone could not start. Use the fallback button after saying the word.");
    }
  }

  function next() {
    stopListening();
    stopReading();
    setTranscript(null);
    setFeedback(null);
    setSelfReported(false);
    setError(null);
    setIndex((value) => value + 1);
  }

  function restart() {
    stopListening();
    stopReading();
    setStarted(true);
    setIndex(0);
    setTranscript(null);
    setFeedback(null);
    setSelfReported(false);
    setError(null);
  }

  if (!started) {
    return (
      <StudentCard title="Speaking practice" description={session.title} icon={Mic} tone="amber">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-6 text-center">
          <p className="text-4xl" aria-hidden>
            🎤
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground">Say it out loud.</h2>
          <p className="mt-2 text-sm text-foreground/65">
            Listen to the model, then say the word or sentence yourself.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-foreground/50">
            Practice only. No score, XP or stars are saved.
          </p>
        </div>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setStarted(true)}
            className={`inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-6 font-semibold text-amber-100 ${tone.buttonSize}`}
          >
            <Mic className="size-5" aria-hidden /> Start speaking
          </button>
        </div>
      </StudentCard>
    );
  }

  if (complete) {
    return (
      <StudentCard title="Speaking practice" description={session.title} icon={Mic} tone="emerald">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-6 text-center">
          <p className="text-4xl" aria-hidden>
            🌟
          </p>
          <h2 className="mt-3 text-2xl font-bold text-foreground">You finished speaking practice!</h2>
          <p className="mt-2 text-sm text-foreground/70">
            Keep saying the words aloud. Nothing was scored or saved.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={restart}
            className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-5 font-semibold text-emerald-100 ${tone.buttonSize}`}
          >
            <RotateCcw className="size-4" aria-hidden /> Practise again
          </button>
          <Link href={backHref} className={PILL}>
            <ArrowLeft className="size-4" aria-hidden /> Back to topics
          </Link>
        </div>
      </StudentCard>
    );
  }

  if (!current) {
    return null;
  }

  return (
    <StudentCard title="Speaking practice" description={session.title} icon={Mic} tone="amber">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <p className="text-xs font-semibold text-foreground/55">
          Word {index + 1} of {steps.length}
        </p>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
        aria-label="Speaking practice progress"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={steps.length}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-amber-400 to-rose-300"
          style={{ width: `${((index + 1) / steps.length) * 100}%` }}
        />
      </div>

      <p className="mt-5 text-sm font-semibold text-foreground/70">{current.instruction}</p>
      <p className="mt-2 text-center text-4xl font-bold text-foreground" aria-label={`Say ${current.spoken}`}>
        {current.label}
      </p>
      <p className="mt-2 text-center text-sm text-foreground/60">{current.hint}</p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={() => speak(current.id, current.spoken)}
          disabled={!readAloudSupported}
          aria-pressed={speaking}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-sky-400/35 bg-sky-400/10 px-5 text-sm font-semibold text-sky-100 transition hover:bg-sky-400/15 disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {speaking ? <Square className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
          {readAloudSupported ? (speaking ? "Stop sound" : "Hear the word") : "Sound not available"}
        </button>

        {recognitionSupported && (
          <button
            type="button"
            onClick={listen}
            aria-pressed={listening}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${tone.buttonSize} ${
              listening
                ? "border-rose-400/50 bg-rose-400/15 text-rose-100"
                : "border-amber-400/40 bg-amber-400/15 text-amber-100 hover:bg-amber-400/20"
            }`}
          >
            <Mic className="size-5" aria-hidden /> {listening ? "Stop listening" : "Tap to speak"}
          </button>
        )}
      </div>

      {!recognitionSupported && (
        <p className="mt-4 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-sm text-sky-100" role="status">
          This browser cannot listen for speech. Say it aloud, then use the button below.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100" role="alert">
          {error}
        </p>
      )}

      {(transcript || feedback || selfReported) && (
        <div className="mt-4 rounded-2xl border border-foreground/12 bg-foreground/5 p-4 text-center" role="status" aria-live="polite">
          {transcript && <p className="text-sm text-foreground/70">I heard: “{transcript}”</p>}
          <p className="mt-1 text-sm font-semibold text-foreground">
            {selfReported ? "Keep practising — say it aloud once more." : feedback ? FEEDBACK[feedback] : ""}
          </p>
          <p className="mt-2 text-xs text-foreground/50">This feedback is only a hint. It is not a score.</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {(!recognitionSupported || error) && !selfReported && (
          <button type="button" onClick={() => setSelfReported(true)} className={PILL}>
            I said it
          </button>
        )}
        <button
          type="button"
          onClick={next}
          disabled={!feedback && !selfReported}
          className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-6 font-semibold text-emerald-100 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {index + 1 >= steps.length ? "Finish" : "Next word"}
        </button>
      </div>
    </StudentCard>
  );
}
