"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Mic, RotateCcw, Square, Volume2 } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import { speechRecognitionErrorMessage, useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { playAudio, type AudioPlayback } from "@/lib/audio/player";
import type { KgLevelId } from "@/lib/kg/curriculum";
import {
  evaluateSpokenAttempt,
  type KgPronounceSession,
  type SpeakFeedback,
} from "@/lib/kg/pronounce-speak";
import { useReadAloud } from "@/lib/pwa/speech";
import { AGE_GROUPS } from "@/lib/parent/age";
import type { LanguageCode } from "@/lib/learning/language";
import { personalize } from "@/lib/student/personalization";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 motion-reduce:transition-none";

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
  const {
    enabled: voiceEnabled,
    supported: readAloudSupported,
    speakingId,
    voiceFallback,
    speak,
    stop: stopReading,
  } = useReadAloud(language);
  const tone = personalize(AGE_GROUPS[levelId] ?? AGE_GROUPS.kg2!);
  const stopReadingRef = useRef(stopReading);
  const audioRef = useRef<AudioPlayback | null>(null);

  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [feedback, setFeedback] = useState<SpeakFeedback | null>(null);
  const [selfReported, setSelfReported] = useState(false);

  const steps = session.rounds.flatMap((round) =>
    round.items.map((item) => ({ ...item, instruction: round.instruction })),
  );
  const current = steps[index] ?? null;
  const complete = started && index >= steps.length;
  const speaking = speakingId === current?.id;
  const playingSound = audioPlaying || speaking;

  const {
    supported: recognitionSupported,
    listening,
    transcript,
    interimTranscript,
    error: recognitionError,
    start: startListening,
    stop: stopListening,
    reset: resetListening,
  } = useSpeechRecognition({
    language,
    onResult: (spoken) => {
      if (!current) return;
      setFeedback(evaluateSpokenAttempt(spoken, current.spoken));
    },
  });

  useEffect(() => {
    stopReadingRef.current = stopReading;
  }, [stopReading]);

  useEffect(() => {
    return () => {
      audioRef.current?.stop();
      audioRef.current = null;
      stopReadingRef.current();
    };
  }, []);

  function stopAudio() {
    audioRef.current?.stop();
    audioRef.current = null;
    setAudioPlaying(false);
  }

  function hearCurrent() {
    if (!current || !voiceEnabled) return;
    if (playingSound) {
      stopReading();
      stopAudio();
      return;
    }

    stopReading();
    if (!readAloudSupported && !current.audioUrl) return;

    if (!current.audioUrl) {
      speak(current.id, current.spoken);
      return;
    }

    setAudioPlaying(true);
    audioRef.current = playAudio(current.audioUrl, {
      onEnd: () => {
        audioRef.current = null;
        setAudioPlaying(false);
      },
      onError: () => {
        audioRef.current = null;
        setAudioPlaying(false);
        speak(current.id, current.spoken);
      },
    });
  }

  function listen() {
    if (!recognitionSupported || !current) return;
    if (listening) {
      stopListening();
      return;
    }

    stopReading();
    setFeedback(null);
    setSelfReported(false);
    startListening();
  }

  function next() {
    stopListening();
    stopReading();
    stopAudio();
    resetListening();
    setFeedback(null);
    setSelfReported(false);
    setIndex((value) => value + 1);
  }

  function restart() {
    stopListening();
    stopReading();
    stopAudio();
    resetListening();
    setStarted(true);
    setIndex(0);
    setFeedback(null);
    setSelfReported(false);
  }

  if (!started) {
    return (
      <StudentCard title="Speaking practice" description={session.title} icon={Mic} tone="amber">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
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
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            🌟
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground sm:text-2xl">You finished speaking practice!</h2>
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
      <p className="mt-2 text-center text-3xl font-bold text-foreground sm:text-4xl" aria-label={`Say ${current.spoken}`}>
        {current.label}
      </p>
      <p className="mt-2 text-center text-sm text-foreground/60">{current.hint}</p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={hearCurrent}
          disabled={!voiceEnabled || (!readAloudSupported && !current.audioUrl)}
          aria-pressed={playingSound}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-sky-400/35 bg-sky-400/10 px-5 text-sm font-semibold text-sky-100 transition hover:bg-sky-400/15 disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {playingSound ? <Square className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
          {!voiceEnabled
            ? "Sound off"
            : playingSound
              ? "Stop sound"
              : readAloudSupported || current.audioUrl
                ? "Hear the word"
                : "Sound not available"}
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

      {voiceFallback && (
        <p className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100" role="status">
          This device has no voice for your language, so the model word is read in English.
        </p>
      )}

      {!recognitionSupported && (
        <p className="mt-4 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-sm text-sky-100" role="status">
          This browser cannot listen for speech. Say it aloud, then use the button below.
        </p>
      )}

      {recognitionError && (
        <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100" role="alert">
          {speechRecognitionErrorMessage(recognitionError)}
        </p>
      )}

      {(transcript || interimTranscript || feedback || selfReported) && (
        <div className="mt-4 rounded-2xl border border-foreground/12 bg-foreground/5 p-4 text-center" role="status" aria-live="polite">
          {transcript ? (
            <p className="text-sm text-foreground/70">I heard: “{interimTranscript || transcript}”</p>
          ) : interimTranscript ? (
            <p className="text-sm text-foreground/70">I am hearing: “{interimTranscript}…”</p>
          ) : null}
          <p className="mt-1 text-sm font-semibold text-foreground">
            {selfReported ? "Keep practising — say it aloud once more." : feedback ? FEEDBACK[feedback] : ""}
          </p>
          <p className="mt-2 text-xs text-foreground/50">This feedback is only a hint. It is not a score.</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {(!recognitionSupported || recognitionError) && !selfReported && (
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
