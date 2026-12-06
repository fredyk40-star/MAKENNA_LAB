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
  const { enabled, speakingId, voiceAvailable, voicesReady, speak, stop } = useReadAloud("en");
  const id = `speak-button:${useId()}`;
  const audioRef = useRef<AudioPlayback | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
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
      setPlaybackError(false);
      stop(id);
      return;
    }

    if (!audioUrl) {
      setPlaybackError(false);
      if (!speak(id, text, { onError: () => setPlaybackError(true) })) setPlaybackError(true);
      return;
    }

    setPlaybackError(false);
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
        if (!speak(id, text, { onError: () => setPlaybackError(true) })) setPlaybackError(true);
      },
    });
  }

  if (!enabled) return null;

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handlePlay}
        disabled={!audioUrl && voicesReady && !voiceAvailable && !playing}
        aria-label={playing ? `Stop listening to ${text}` : `Listen to ${text}`}
        aria-pressed={playing}
        className={`mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        <span aria-hidden="true">{playing ? "🔉" : "🔊"}</span>
        <span>{playing ? "Stop" : label}</span>
      </button>
      {voicesReady && !voiceAvailable && !audioUrl && (
        <span className="text-xs text-amber-200" role="status">
          No offline voice is installed. Add a speech voice in device settings.
        </span>
      )}
      {playbackError && (
        <span className="text-xs text-amber-200" role="status">
          {!voiceAvailable
            ? "No offline voice is ready. Check your device's text-to-speech settings."
            : "Audio could not be played. Check your device's media volume and try again."}
        </span>
      )}
    </div>
  );
}
