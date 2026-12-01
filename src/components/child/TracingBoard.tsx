"use client";

import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { speakText } from "@/components/child/SpeakButton";

type TracingLetter = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
};

type Props = {
  letters: TracingLetter[];
};

type TracingCanvasProps = {
  guideText: string;
  ariaLabel: string;
  onDrawn?: () => void;
};

export function TracingCanvas({ guideText, ariaLabel, onDrawn }: TracingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  function getPoint(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startDrawing(event: ReactPointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    const context = event.currentTarget.getContext("2d");
    if (!context) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getPoint(event);
    drawingRef.current = true;
    lastPointRef.current = point;
    onDrawn?.();
    context.fillStyle = "#1e3a8a";
    context.beginPath();
    context.arc(point.x, point.y, 7, 0, Math.PI * 2);
    context.fill();
  }

  function draw(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const previous = lastPointRef.current;
    const context = canvasRef.current?.getContext("2d");
    if (!context || !previous) return;

    const point = getPoint(event);
    context.strokeStyle = "#1e3a8a";
    context.lineWidth = 14;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPointRef.current = point;
  }

  function stopDrawing(event: ReactPointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    lastPointRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div className="relative mx-auto aspect-[640/420] w-full max-w-2xl overflow-hidden rounded-xl border border-card-border bg-card shadow">
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <svg aria-hidden="true" className="h-full w-full text-foreground/30" viewBox="0 0 640 420">
          <text
            x="320"
            y="285"
            textAnchor="middle"
            fontSize={guideText.length > 8 ? 75 : guideText.length > 3 ? 125 : 310}
            fontWeight="700"
            fill="none"
            stroke="currentColor"
            strokeDasharray="3 7"
            strokeWidth="3"
          >
            {guideText}
          </text>
        </svg>
        <span className="absolute bottom-3 left-3 rounded bg-card/90 px-2 py-1 text-xs font-medium text-foreground/50">
          <span className="mr-1 text-emerald-600">● 1 START</span>
          Follow the dotted guide →
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={640}
        height={420}
        aria-label={ariaLabel}
        className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={startDrawing}
        onPointerMove={draw}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onPointerLeave={stopDrawing}
      />
    </div>
  );
}

export function TracingBoard({ letters }: Props) {
  const [activeId, setActiveId] = useState(letters[0]?.id ?? "");
  const [resetKey, setResetKey] = useState(0);

  const active = letters.find((letter) => letter.id === activeId) ?? letters[0];

  function selectLetter(letter: TracingLetter) {
    setActiveId(letter.id);
    speakText(letter.uppercase);
  }

  function clearCanvas() {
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
        guideText={`${active.uppercase} ${active.lowercase}`}
        ariaLabel={`Trace the letter ${active.uppercase}`}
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
          Practising <span className="font-semibold text-primary">{active.uppercase}/{active.lowercase}</span> · {active.name}
        </span>
      </div>
    </div>
  );
}
