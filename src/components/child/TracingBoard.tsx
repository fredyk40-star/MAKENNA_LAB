"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const active = letters.find((letter) => letter.id === activeId) ?? letters[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    drawingRef.current = false;
    lastPointRef.current = null;
  }, [activeId]);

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

  function clearCanvas() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    drawingRef.current = false;
    lastPointRef.current = null;
  }

  if (!active) {
    return (
      <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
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
            onClick={() => setActiveId(letter.id)}
            aria-pressed={letter.id === active.id}
            className={`rounded px-3 py-1 font-semibold shadow ${
              letter.id === active.id
                ? "bg-indigo-600 text-white"
                : "bg-white bg-opacity-80 text-indigo-700 hover:bg-opacity-100"
            }`}
          >
            {letter.uppercase}
          </button>
        ))}
      </div>

      <div className="relative mx-auto aspect-[640/420] w-full max-w-2xl overflow-hidden rounded-xl border border-indigo-100 bg-white shadow">
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-8xl font-bold text-indigo-100 sm:text-9xl">
            {active.uppercase} {active.lowercase}
          </span>
          <span className="mt-2 text-xs font-medium uppercase tracking-wide text-indigo-300">
            Trace the letter here
          </span>
        </div>
        <canvas
          ref={canvasRef}
          width={640}
          height={420}
          aria-label={`Trace the letter ${active.uppercase}`}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={startDrawing}
          onPointerMove={draw}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onPointerLeave={stopDrawing}
        />
      </div>

      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={clearCanvas}
          className="rounded bg-white bg-opacity-80 px-4 py-2 text-sm font-semibold text-indigo-700 shadow hover:bg-opacity-100"
        >
          Clear
        </button>
        <span className="text-sm text-gray-600">
          Practising <span className="font-semibold text-indigo-700">{active.uppercase}/{active.lowercase}</span> · {active.name}
        </span>
      </div>
    </div>
  );
}
