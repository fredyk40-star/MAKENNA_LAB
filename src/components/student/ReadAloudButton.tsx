"use client";

import { useState } from "react";
import { Square, Volume2 } from "lucide-react";

import { languageLabel } from "@/lib/learning/language";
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
  compact = false,
}: {
  id: string;
  text: string;
  language: unknown;
  label?: string;
  className?: string;
  /** Icon-only control, for placing beside dense section headings. */
  compact?: boolean;
}) {
  const { supported, speakingId, voiceFallback, voiceAvailable, voicesReady, speak, stop } = useReadAloud(language);
  const [playbackError, setPlaybackError] = useState(false);
  if (!supported || !text.trim()) return null;
  const speaking = speakingId === id;
  const voiceStatus = voicesReady && voiceFallback
    ? `This device has no offline ${languageLabel(language)} voice, so the closest available local voice is used.`
    : voicesReady && !voiceAvailable
      ? "No offline voice is installed. Install a device voice to read questions aloud."
      : null;

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => {
          setPlaybackError(false);
          if (speaking) {
            stop(id);
            return;
          }
          if (!speak(id, text, { onError: () => setPlaybackError(true) })) setPlaybackError(true);
        }}
        aria-label={speaking ? "Stop reading" : label}
        aria-pressed={speaking}
        title={speaking ? "Stop reading" : label}
        className={`inline-flex items-center gap-1.5 rounded-full border transition ${
          compact ? "size-9 justify-center p-0" : "px-3 py-1.5 text-xs font-semibold"
        } ${
          speaking
            ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-600"
            : "border-foreground/15 bg-foreground/5 text-foreground/65 hover:bg-foreground/10"
        } ${className}`}
      >
        {speaking ? <Square className="size-3.5" aria-hidden /> : <Volume2 className="size-3.5" aria-hidden />}
        {compact ? null : speaking ? "Stop" : label}
      </button>
      {voiceStatus && <span className="text-xs text-amber-600" role="status">{voiceStatus}</span>}
      {playbackError && (
        <span className="text-xs text-amber-600" role="status">
          {!voiceAvailable
            ? "No offline voice is ready. Check your device's text-to-speech settings."
            : "Speech did not start. Check your device's media volume and try again."}
        </span>
      )}
    </div>
  );
}
