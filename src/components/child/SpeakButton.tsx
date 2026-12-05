"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useReadAloud } from "@/lib/pwa/speech";
import { playAudio, type AudioPlayback } from "@/lib/audio/player";

// Kept for the many games and lessons that only need one-shot coaching.
export { speakText } from "@/lib/speech/engine";

type SpeakButtonProps = {
  audioUrl?: string | null;
  text: string;
  label?: string;
  className?: string;
};

export function SpeakButton({ audioUrl, text, label = "Listen", className = "" }: SpeakButtonProps) {
  const { enabled, speakingId, speak, stop } = useReadAloud("en");
  const id = `speak-button:${useId()}`;
  const audioRef = useRef<AudioPlayback | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const speaking = speakingId === id;
  const playing = audioPlaying || speaking;

  useEffect(
    () => () => {
      audioRef.current?.stop();
      audioRef.current = null;
      stop(id);
    },
    [id, stop],
  );

  function handlePlay() {
    if (playing) {
      audioRef.current?.stop();
      audioRef.current = null;
      setAudioPlaying(false);
      stop(id);
      return;
    }

    if (!audioUrl) {
      speak(id, text);
      return;
    }

    setAudioPlaying(true);
    audioRef.current = playAudio(audioUrl, {
      onEnd: () => {
        audioRef.current = null;
        setAudioPlaying(false);
      },
      onError: () => {
        // Missing or blocked recording: fall back to the device voice.
        audioRef.current = null;
        setAudioPlaying(false);
        speak(id, text);
      },
    });
  }

  if (!enabled) return null;

  return (
    <button
      type="button"
      onClick={handlePlay}
      aria-label={playing ? `Stop listening to ${text}` : `Listen to ${text}`}
      aria-pressed={playing}
      className={`mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-95 ${className}`}
    >
      <span aria-hidden="true">{playing ? "🔉" : "🔊"}</span>
      <span>{playing ? "Stop" : label}</span>
    </button>
  );
}
