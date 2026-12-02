"use client";

import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { saveNumberProgress } from "@/lib/child-numbers";

type Point = { x: number; y: number };

type TraceShape = {
  id: string;
  name: string;
  instruction: string;
  fact: string;
  outline: Point[];
};

const SIZE = 340;
const CENTER = SIZE / 2;
const TRACE_TOLERANCE = 32;

function circlePoints(radius: number, count = 56): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    return { x: CENTER + radius * Math.cos(angle), y: CENTER + radius * Math.sin(angle) };
  });
}

function ellipsePoints(rx: number, ry: number, count = 56): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    return { x: CENTER + rx * Math.cos(angle), y: CENTER + ry * Math.sin(angle) };
  });
}

function fromCorners(corners: Point[], perEdge = 14): Point[] {
  return corners.flatMap((corner, index) => {
    const next = corners[(index + 1) % corners.length]!;
    return Array.from({ length: perEdge }, (_, step) => {
      const t = step / perEdge;
      return { x: corner.x + (next.x - corner.x) * t, y: corner.y + (next.y - corner.y) * t };
    });
  });
}

function starPoints(): Point[] {
  return fromCorners(
    Array.from({ length: 10 }, (_, index) => {
      const radius = index % 2 === 0 ? 138 : 58;
      const angle = (index / 10) * Math.PI * 2 - Math.PI / 2;
      return { x: CENTER + radius * Math.cos(angle), y: CENTER + radius * Math.sin(angle) };
    }),
    6,
  );
}

const TRACE_SHAPES: TraceShape[] = [
  {
    id: "circle",
    name: "Circle",
    instruction: "Start at the green dot. Go all the way around the circle.",
    fact: "A circle has one curved side and no corners.",
    outline: circlePoints(130),
  },
  {
    id: "square",
    name: "Square",
    instruction: "Start at the green dot. Four straight lines, and four corners.",
    fact: "A square has four equal sides and four corners.",
    outline: fromCorners([
      { x: 55, y: 55 },
      { x: 285, y: 55 },
      { x: 285, y: 285 },
      { x: 55, y: 285 },
    ]),
  },
  {
    id: "triangle",
    name: "Triangle",
    instruction: "Start at the green dot. Three straight lines, and three corners.",
    fact: "A triangle has three straight sides and three corners.",
    outline: fromCorners([
      { x: 170, y: 42 },
      { x: 298, y: 284 },
      { x: 42, y: 284 },
    ]),
  },
  {
    id: "rectangle",
    name: "Rectangle",
    instruction: "Start at the green dot. Two long sides and two short sides.",
    fact: "A rectangle has four sides. Opposite sides are the same length.",
    outline: fromCorners([
      { x: 40, y: 100 },
      { x: 300, y: 100 },
      { x: 300, y: 240 },
      { x: 40, y: 240 },
    ]),
  },
  {
    id: "oval",
    name: "Oval",
    instruction: "Start at the green dot. Go around the oval, a long curve.",
    fact: "An oval looks like a stretched circle. It has no corners.",
    outline: ellipsePoints(142, 94),
  },
  {
    id: "star",
    name: "Star",
    instruction: "Start at the green dot. Point out and in, all the way around.",
    fact: "A star has ten straight sides and ten corners.",
    outline: starPoints(),
  },
];

function pathData(outline: Point[], closed = true) {
  return outline
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ")
    .concat(closed ? " Z" : "");
}

function coverage(outline: Point[], drawn: Point[]) {
  if (drawn.length < 8) return 0;
  const step = Math.max(1, Math.floor(outline.length / 40));
  let checked = 0;
  let hit = 0;
  for (let index = 0; index < outline.length; index += step) {
    const target = outline[index]!;
    checked += 1;
    const near = drawn.some((point) => {
      const dx = point.x - target.x;
      const dy = point.y - target.y;
      return dx * dx + dy * dy <= TRACE_TOLERANCE * TRACE_TOLERANCE;
    });
    if (near) hit += 1;
  }
  return checked === 0 ? 0 : hit / checked;
}

export function ShapeTracing() {
  const toast = useToast();
  const [shapeIndex, setShapeIndex] = useState(0);
  const [scoredShapes, setScoredShapes] = useState<string[]>([]);
  const [resetKey, setResetKey] = useState(0);
  const [guideVisible, setGuideVisible] = useState(true);
  const [demoDot, setDemoDot] = useState(true);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const pointsRef = useRef<Point[]>([]);

  const shape = TRACE_SHAPES[shapeIndex]!;

  function clearCanvas() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    pointsRef.current = [];
    lastPointRef.current = null;
    setProgress(0);
    setMessage("");
    setComplete(false);
    setResetKey((current) => current + 1);
  }

  function chooseShape(nextIndex: number) {
    const next = TRACE_SHAPES[nextIndex]!;
    setShapeIndex(nextIndex);
    clearCanvas();
    setGuideVisible(true);
    setDemoDot(true);
    speakText(`${next.name}. ${next.instruction}`);
  }

  function getPoint(event: ReactPointerEvent<HTMLCanvasElement>): Point {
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
    pointsRef.current.push(point);
    context.fillStyle = "#1d4ed8";
    context.beginPath();
    context.arc(point.x, point.y, 6, 0, Math.PI * 2);
    context.fill();
  }

  function draw(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const previous = lastPointRef.current;
    const context = canvasRef.current?.getContext("2d");
    if (!context || !previous) return;

    const point = getPoint(event);
    context.strokeStyle = "#1d4ed8";
    context.lineWidth = 14;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPointRef.current = point;
    pointsRef.current.push(point);
  }

  function stopDrawing(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;

    const ratio = coverage(shape.outline, pointsRef.current);
    setProgress(Math.round(ratio * 100));
    if (ratio < 0.25) return;

    if (ratio >= 0.7) {
      setComplete(true);
      const text = `Well done! You traced the ${shape.name.toLowerCase()}. ${shape.fact}`;
      setMessage(text);
      speakText(text);
      toast.celebrate(`${shape.name} traced! ⭐`);
      if (!scoredShapes.includes(shape.id)) {
        setScoredShapes((current) => [...current, shape.id]);
        void saveNumberProgress("shapes-measurement", Math.round(ratio * 100)).catch(() => {});
      }
      return;
    }

    setMessage(`You are on the way. You covered ${Math.round(ratio * 100)}% of the ${shape.name.toLowerCase()}. Follow the dotted line a little more.`);
  }

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Trace the shapes</h2>
          <p className="mt-1 text-sm text-foreground/70">{shape.instruction}</p>
        </div>
        <SpeakButton text={`${shape.name}. ${shape.instruction}`} label="Hear how to trace" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-3xl border border-card-border bg-background">
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="pointer-events-none absolute inset-0 h-full w-full text-emerald-500/40"
          >
            {guideVisible ? (
              <>
                <path
                  d={pathData(shape.outline)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeDasharray="10 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx={shape.outline[0]!.x} cy={shape.outline[0]!.y} r="11" fill="#16a34a" />
                {demoDot ? (
                  <circle r="9" fill="#0f766e">
                    <animateMotion dur="5s" repeatCount="indefinite" path={pathData(shape.outline)} />
                  </circle>
                ) : null}
              </>
            ) : null}
          </svg>
          <canvas
            key={`${shape.id}-${resetKey}`}
            ref={canvasRef}
            width={SIZE}
            height={SIZE}
            aria-label={`Drawing area to trace a ${shape.name}. Follow the dotted outline with your finger or mouse.`}
            className="absolute inset-0 h-full w-full touch-none"
            onPointerDown={startDrawing}
            onPointerMove={draw}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onPointerLeave={stopDrawing}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-card-border bg-background p-4">
            <p className="text-sm font-semibold text-foreground/70">Outline covered</p>
            <p className="text-3xl font-extrabold text-primary">{progress}%</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-foreground/10">
              <div
                className={`h-3 rounded-full transition-all ${complete ? "bg-emerald-500" : "bg-sky-500"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-foreground/60">Cover 70% of the dotted line to finish.</p>
          </div>

          <button
            type="button"
            onClick={() => setGuideVisible((current) => !current)}
            aria-pressed={!guideVisible}
            className="min-h-11 rounded-xl border border-card-border bg-background px-4 text-sm font-bold text-foreground hover:bg-foreground/5"
          >
            {guideVisible ? "🙈 Hide guide (from memory)" : "👀 Show the guide"}
          </button>
          <button
            type="button"
            onClick={clearCanvas}
            className="min-h-11 rounded-xl border border-card-border bg-background px-4 text-sm font-bold text-foreground hover:bg-foreground/5"
          >
            🧽 Clear my drawing
          </button>
          <button
            type="button"
            onClick={() => {
              setDemoDot((current) => !current);
              if (!demoDot) speakText(shape.instruction);
            }}
            aria-pressed={demoDot}
            className="min-h-11 rounded-xl border border-card-border bg-background px-4 text-sm font-bold text-foreground hover:bg-foreground/5"
          >
            {demoDot ? "⏸ Stop the moving dot" : "▶ Watch the moving dot"}
          </button>
        </div>
      </div>

      {message ? (
        <p
          role="status"
          className={`mt-4 rounded-xl p-3 text-center font-semibold ${
            complete
              ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100"
              : "bg-sky-50 text-sky-900 dark:bg-sky-950/30 dark:text-sky-100"
          }`}
        >
          {message}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => chooseShape((shapeIndex + 1) % TRACE_SHAPES.length)}
          className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90"
        >
          Next shape →
        </button>
      </div>

      <StaggeredGrid columns={3} gap="sm" className="mt-6">
        {TRACE_SHAPES.map((item, index) => {
          const scored = scoredShapes.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === shape.id}
              onClick={() => chooseShape(index)}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition ${
                item.id === shape.id
                  ? "border-primary bg-primary/10"
                  : "border-card-border bg-background hover:bg-foreground/5"
              }`}
            >
              <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="size-9 shrink-0">
                <path
                  d={pathData(item.outline)}
                  fill={item.id === shape.id ? "#34d399" : "#bfdbfe"}
                  stroke={item.id === shape.id ? "#047857" : "#1d4ed8"}
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">{item.name}</span>
                <span className="block text-xs text-foreground/60">{scored ? "⭐ Traced" : "Not traced yet"}</span>
              </span>
            </button>
          );
        })}
      </StaggeredGrid>
    </section>
  );
}
