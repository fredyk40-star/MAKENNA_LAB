"use client";

import { useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { playChildFeedback } from "@/lib/child-feedback";

import { TracingCanvas } from "./tracing/TracingCanvas";
import type { TracingCanvasHandle } from "./tracing/types";

export { TracingCanvas };
export type { TracingCanvasHandle };

type TracingLetter = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
};

type Props = {
  letters: TracingLetter[];
};

export function TracingBoard({ letters }: Props) {
  const [activeId, setActiveId] = useState(letters[0]?.id ?? "");
  const [resetKey, setResetKey] = useState(0);
  const canvasRef = useRef<TracingCanvasHandle | null>(null);

  const active = letters.find((letter) => letter.id === activeId) ?? letters[0];

  function selectLetter(letter: TracingLetter) {
    setActiveId(letter.id);
    setResetKey((current) => current + 1);
    playChildFeedback("tap");
    speakText(letter.uppercase);
  }

  function clearCanvas() {
    if (canvasRef.current) {
      canvasRef.current.clear();
      return;
    }
    setResetKey((current) => current + 1);
  }

  if (!active) {
    return (
      <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
        No letters have been added yet.
      </p>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {letters.map((letter) => (
          <button
            key={letter.id}
            type="button"
            onClick={() => selectLetter(letter)}
            aria-pressed={letter.id === active.id}
            className={`rounded px-3 py-1 font-semibold shadow ${
              letter.id === active.id
                ? "bg-primary text-primary-foreground"
                : "border border-card-border bg-card text-foreground/75 hover:bg-foreground/5"
            }`}
          >
            {letter.uppercase}
          </button>
        ))}
      </div>

      <TracingCanvas
        key={`${active.id}-${resetKey}`}
        ref={canvasRef}
        guideText={`${active.uppercase} ${active.lowercase}`}
        ariaLabel={`Trace the letter ${active.uppercase}`}
        showToolbar
      />

      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => speakText(active.uppercase)}
          className="rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow hover:opacity-90"
        >
          🔊 Hear {active.uppercase}
        </button>
        <button
          type="button"
          onClick={clearCanvas}
          className="rounded border border-card-border bg-card px-4 py-2 text-sm font-semibold text-foreground/75 shadow hover:bg-foreground/5"
        >
          Clear
        </button>
        <span className="text-sm text-foreground/50">
          Practising{" "}
          <span className="font-semibold text-primary">
            {active.uppercase}/{active.lowercase}
          </span>{" "}
          · {active.name}
        </span>
      </div>
    </div>
  );
}
