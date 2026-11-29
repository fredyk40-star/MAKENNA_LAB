"use client";

import { Square, Volume2 } from "lucide-react";

import { useReadAloud } from "@/lib/pwa/speech";

/**
 * Small read-aloud control used on lessons and quiz questions. It only renders
 * when the browser has the Web Speech API, so unsupported devices see nothing
 * rather than a dead button.
 */
export function ReadAloudButton({
  id,
  text,
  language,
  label = "Read aloud",
  className = "",
}: {
  id: string;
  text: string;
  language: unknown;
  label?: string;
  className?: string;
}) {
  const { supported, speakingId, speak } = useReadAloud(language);
  if (!supported || !text.trim()) return null;
  const speaking = speakingId === id;

  return (
    <button
      type="button"
      onClick={() => speak(id, text)}
      aria-label={speaking ? "Stop reading" : label}
      aria-pressed={speaking}
      title={speaking ? "Stop reading" : label}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        speaking
          ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
          : "border-foreground/15 bg-foreground/5 text-foreground/65 hover:bg-foreground/10"
      } ${className}`}
    >
      {speaking ? <Square className="size-3.5" aria-hidden /> : <Volume2 className="size-3.5" aria-hidden />}
      {speaking ? "Stop" : label}
    </button>
  );
}
