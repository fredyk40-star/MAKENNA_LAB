"use client";

import { useState } from "react";

type SpeakButtonProps = {
  audioUrl?: string | null;
  text: string;
  label?: string;
  className?: string;
};

export function speakText(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB"; // Matches Ghana's British English standard
  utterance.rate = 0.85;    // Slightly slower for young learners
  window.speechSynthesis.speak(utterance);
}

export function SpeakButton({ audioUrl, text, label = "Listen", className = "" }: SpeakButtonProps) {
  const [playing, setPlaying] = useState(false);

  function handlePlay() {
    setPlaying(true);

    if (!audioUrl) {
      speakText(text);
      setTimeout(() => setPlaying(false), 900);
      return;
    }

    const audio = new Audio(audioUrl);
    audio.onended = () => setPlaying(false);
    audio.onerror = () => {
      speakText(text);
      setTimeout(() => setPlaying(false), 900);
    };
    audio.play().catch(() => {
      speakText(text);
      setTimeout(() => setPlaying(false), 900);
    });
  }

  return (
    <button
      type="button"
      onClick={handlePlay}
      aria-label={`Listen to ${text}`}
      className={`mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-95 ${className}`}
    >
      <span aria-hidden="true">{playing ? "🔉" : "🔊"}</span>
      <span>{playing ? "Playing..." : label}</span>
    </button>
  );
}
