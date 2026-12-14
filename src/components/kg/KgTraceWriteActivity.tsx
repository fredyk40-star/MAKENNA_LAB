"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, Check, ChevronRight, Eraser, Pencil, RotateCcw, Square, Volume2 } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import type { KgLevelId } from "@/lib/kg/curriculum";
import {
  evaluateTraceStroke,
  toSvgPoints,
  type KgTracePoint,
  type KgTraceSession,
} from "@/lib/kg/trace-write";
import type { LanguageCode } from "@/lib/learning/language";
import { AGE_GROUPS } from "@/lib/parent/age";
import { playStudentSound } from "@/lib/student/sound";
import { useReadAloud } from "@/lib/pwa/speech";
import { personalize } from "@/lib/student/personalization";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 motion-reduce:transition-none";

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function KgTraceWriteActivity({
  levelId,
  session,
  language,
  backHref,
}: {
  levelId: KgLevelId;
  session: KgTraceSession;
  language: LanguageCode;
  backHref: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointsRef = useRef<KgTracePoint[]>([]);
  const drawingRef = useRef(false);

  const [itemIndex, setItemIndex] = useState(0);
  const [strokeIndex, setStrokeIndex] = useState(0);
  const [drawnPoints, setDrawnPoints] = useState<KgTracePoint[]>([]);
  const [feedback, setFeedback] = useState("Start at the green dot.");
  const [drawing, setDrawing] = useState(false);

  const { supported, speakingId, speak, stop } = useReadAloud(language);
  const tone = personalize(AGE_GROUPS[levelId] ?? AGE_GROUPS.kg1!);
  const item = session.items[itemIndex]!;
  const stroke = item.strokes[strokeIndex] ?? null;
  const isLastItem = itemIndex + 1 >= session.items.length;
  const speaking = speakingId === item.id;

  function resetStroke(message = "Start at the green dot.") {
    pointsRef.current = [];
    drawingRef.current = false;
    setDrawnPoints([]);
    setDrawing(false);
    setFeedback(message);
  }

  function chooseItem(index: number) {
    if (index === itemIndex) return;
    stop();
    setItemIndex(index);
    setStrokeIndex(0);
    resetStroke();
  }

  function pointFromEvent(event: ReactPointerEvent<SVGSVGElement>): KgTracePoint {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * 100),
      y: clamp(((event.clientY - rect.top) / rect.height) * 100),
    };
  }

  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (!stroke || drawingRef.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; drawing still works without it.
    }
    drawingRef.current = true;
    setDrawing(true);
    pointsRef.current = [pointFromEvent(event)];
    setDrawnPoints([...pointsRef.current]);
    setFeedback("Keep going along the dotted line.");
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!stroke || !drawingRef.current) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    const last = pointsRef.current[pointsRef.current.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 1) return;
    pointsRef.current = [...pointsRef.current, point];
    setDrawnPoints([...pointsRef.current]);
  }

  function handlePointerEnd(event: ReactPointerEvent<SVGSVGElement>) {
    if (!stroke || !drawingRef.current) return;
    event.preventDefault();
    drawingRef.current = false;
    setDrawing(false);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore browsers that release capture before this handler runs.
    }

    const result = evaluateTraceStroke(stroke.points, pointsRef.current);
    if (result.passed) {
      playStudentSound("success");
      setStrokeIndex((value) => value + 1);
      resetStroke(strokeIndex + 1 >= item.strokes.length ? "You finished this one!" : "Lovely! Next stroke.");
      return;
    }
    resetStroke("Try again. Start at the green dot.");
  }

  function handlePointerCancel() {
    resetStroke("Try again. Start at the green dot.");
  }

  function clearStroke() {
    stop();
    resetStroke();
  }

  function skipStroke() {
    if (!stroke) return;
    stop();
    setStrokeIndex((value) => value + 1);
    resetStroke(strokeIndex + 1 >= item.strokes.length ? "You finished this one!" : "Next stroke.");
  }

  function nextItem() {
    if (isLastItem) return;
    stop();
    setItemIndex((value) => value + 1);
    setStrokeIndex(0);
    resetStroke();
  }

  function replayItem() {
    stop();
    setStrokeIndex(0);
    resetStroke();
  }

  if (!stroke) {
    return (
      <StudentCard title="Trace & Write" description={session.title} icon={Pencil} tone="emerald">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            🎉
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground sm:text-2xl">You finished tracing {item.label}!</h2>
          <p className="mt-2 text-sm text-foreground/70">
            {isLastItem ? "That is every guide in this topic." : "Ready for another one?"}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-foreground/50">
            This was practice. Stars come from reviewed quizzes, not from tracing.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {!isLastItem && (
            <button
              type="button"
              onClick={nextItem}
              className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-5 font-semibold text-emerald-100 ${tone.buttonSize}`}
            >
              Next one <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={replayItem}
            className={`inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-5 font-semibold text-sky-100 ${tone.buttonSize}`}
          >
            <RotateCcw className="size-4" aria-hidden /> Trace it again
          </button>
          <Link href={backHref} className={PILL}>
            <ArrowLeft className="size-4" aria-hidden /> Back to topics
          </Link>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard title="Trace & Write" description={session.title} icon={Pencil} tone="sky">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <p className="text-xs font-semibold text-foreground/55">
          Stroke {strokeIndex + 1} of {item.strokes.length}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Choose what to trace">
        {session.items.map((traceItem, index) => (
          <button
            key={traceItem.id}
            type="button"
            onClick={() => chooseItem(index)}
            aria-current={index === itemIndex ? "step" : undefined}
            className={`min-h-12 rounded-full border px-4 text-sm font-semibold transition motion-reduce:transition-none ${
              index === itemIndex
                ? "border-sky-400/50 bg-sky-400/20 text-sky-100"
                : "border-foreground/12 bg-foreground/5 text-foreground/65 hover:bg-foreground/10"
            }`}
          >
            {traceItem.glyph} {traceItem.label}
          </button>
        ))}
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
        aria-label="Strokes finished"
        aria-valuenow={strokeIndex}
        aria-valuemin={0}
        aria-valuemax={item.strokes.length}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-300"
          style={{ width: `${(strokeIndex / item.strokes.length) * 100}%` }}
        />
      </div>

      <p className="sr-only">{item.prompt}</p>
      <div className="mt-5 text-center">
        <h3 className="text-lg font-bold text-foreground">Trace {item.label}</h3>
        {supported ? (
          <button
            type="button"
            onClick={() => speak(item.id, `${item.prompt} ${stroke.hint}`)}
            aria-pressed={speaking}
            aria-label={speaking ? "Stop the sound" : "Hear the instruction again"}
            className={`mt-3 inline-flex w-full items-center justify-center gap-3 rounded-2xl border px-5 font-bold transition active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 ${tone.buttonSize} ${
              speaking
                ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                : "border-sky-400/35 bg-sky-400/10 text-sky-100 hover:bg-sky-400/15"
            }`}
          >
            {speaking ? <Square className="size-5" aria-hidden /> : <Volume2 className="size-6" aria-hidden />}
            {speaking ? "Stop sound" : "Listen"}
          </button>
        ) : (
          <p className="mt-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-100" role="status">
            Sound is not available here. {item.prompt} {stroke.hint}
          </p>
        )}
      </div>

      <div className="mt-5 rounded-3xl border border-foreground/12 bg-foreground/5 p-2 sm:p-3">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          className="aspect-square w-full touch-none select-none rounded-2xl bg-white/[0.03]"
          aria-label={`Tracing area for ${item.label}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerCancel}
        >
          {item.strokes.map((traceStroke, index) => {
            const isDone = index < strokeIndex;
            const isCurrent = index === strokeIndex;
            return (
              <polyline
                key={traceStroke.id}
                points={toSvgPoints(traceStroke.points)}
                fill="none"
                stroke={isDone ? "#34d399" : isCurrent ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.14)"}
                strokeWidth={isCurrent ? 4 : 3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={isDone ? undefined : "3 3"}
              />
            );
          })}
          <circle cx={stroke.points[0]!.x} cy={stroke.points[0]!.y} r={3.2} fill="#34d399" stroke="#052e2b" strokeWidth={0.8} />
          {drawnPoints.length > 1 && (
            <polyline
              points={toSvgPoints(drawnPoints)}
              fill="none"
              stroke="#67e8f9"
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {drawing && drawnPoints.length === 1 && (
            <circle cx={drawnPoints[0]!.x} cy={drawnPoints[0]!.y} r={2.4} fill="#67e8f9" />
          )}
        </svg>
      </div>

      <p className="mt-4 text-center text-sm font-semibold text-foreground/70" role="status" aria-live="polite">
        {feedback}
      </p>
      <p className="mt-1 text-center text-xs text-foreground/45">{stroke.hint}</p>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={clearStroke}
          className={`inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-5 font-semibold text-foreground/75 ${tone.buttonSize}`}
        >
          <Eraser className="size-4" aria-hidden /> Clear
        </button>
        <button
          type="button"
          onClick={skipStroke}
          className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-5 font-semibold text-emerald-100 ${tone.buttonSize}`}
        >
          <Check className="size-4" aria-hidden /> Skip stroke
        </button>
      </div>

      <p className="mt-4 text-center text-xs leading-relaxed text-foreground/45">
        Practice only. No XP or stars are recorded for tracing.
      </p>
    </StudentCard>
  );
}
