"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { isChildSfxMuted, playChildFeedback } from "@/lib/child-feedback";
import { cn } from "@/lib/utils";

import { COLOR_PALETTES, DEFAULT_COLOR, DEFAULT_PALETTE } from "./palettes";
import { PAPER_TEXTURES, TEXTURE_BY_ID } from "./textures";
import { DRAWING_TOOLS, TOOL_BY_ID } from "./tools";
import { scoreTraceMasks } from "@/lib/child/tracing-score";
import type {
  DrawingTool,
  DrawingToolId,
  PaperTextureId,
  Point,
  Stroke,
  TracingCanvasHandle,
  TracingGuide,
} from "./types";

type Props = {
  guideText?: string;
  guide?: TracingGuide;
  ariaLabel: string;
  onDrawn?: () => void;
  onStrokeEnd?: (strokes: Stroke[]) => void;
  className?: string;
  showToolbar?: boolean;
  showGuide?: boolean;
  animateGuide?: boolean;
  initialTool?: DrawingToolId;
  initialColor?: string;
};

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 420;
const MAX_HISTORY = 60;

function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `stroke-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getPressure(event: ReactPointerEvent<HTMLCanvasElement>) {
  const p = event.nativeEvent.pressure;
  if (!Number.isFinite(p) || p <= 0) return 0.5;
  return Math.max(0.1, Math.min(1, p));
}

function pointDistance(a: Point, b: Point) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function strokeWidth(tool: DrawingTool, size: number, pressure: number) {
  const pressureFactor = tool.pressureAffectsWidth ? 0.45 + pressure * 0.9 : 1;
  return Math.max(1, tool.baseWidth * tool.sizeMultiplier * size * pressureFactor);
}

function strokeAlpha(tool: DrawingTool, pressure: number) {
  if (!tool.pressureAffectsAlpha) return tool.maxAlpha;
  return tool.minAlpha + (tool.maxAlpha - tool.minAlpha) * pressure;
}

function drawPaper(ctx: CanvasRenderingContext2D, textureId: PaperTextureId) {
  const texture = TEXTURE_BY_ID[textureId];
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = texture.background;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = texture.patternColor ?? "transparent";
  ctx.fillStyle = texture.patternColor ?? "transparent";
  ctx.lineWidth = 1;
  if (texture.pattern === "lines") {
    for (let y = 36; y < CANVAS_HEIGHT; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }
  } else if (texture.pattern === "grid") {
    for (let x = 0; x <= CANVAS_WIDTH; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_HEIGHT; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }
  } else if (texture.pattern === "dots") {
    const gap = 28;
    for (let y = gap / 2; y < CANVAS_HEIGHT; y += gap) {
      for (let x = gap / 2; x < CANVAS_WIDTH; x += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const tool = TOOL_BY_ID[stroke.tool];
  const points = stroke.points;
  if (points.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = tool.composite;
  ctx.lineCap = tool.lineCap;
  ctx.lineJoin = tool.lineJoin;
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.shadowBlur = tool.shadowBlur;
  ctx.shadowColor = tool.composite === "destination-out" ? "transparent" : stroke.color;

  if (points.length === 1) {
    const p = points[0]!;
    ctx.globalAlpha = strokeAlpha(tool, p.pressure);
    ctx.beginPath();
    ctx.arc(p.x, p.y, strokeWidth(tool, stroke.size, p.pressure) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  let previous = points[0]!;
  for (let i = 1; i < points.length; i += 1) {
    const point = points[i]!;
    const before = i >= 2 ? points[i - 2]! : previous;
    const startX = (before.x + previous.x) / 2;
    const startY = (before.y + previous.y) / 2;
    const midX = (previous.x + point.x) / 2;
    const midY = (previous.y + point.y) / 2;
    const pressure = (previous.pressure + point.pressure) / 2;
    ctx.globalAlpha = strokeAlpha(tool, pressure);
    ctx.lineWidth = strokeWidth(tool, stroke.size, pressure);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(previous.x, previous.y, midX, midY);
    ctx.stroke();
    previous = point;
  }
  // Finish the final segment with a dot so strokes do not stop short of the pointer.
  const last = points[points.length - 1]!;
  ctx.globalAlpha = strokeAlpha(tool, last.pressure);
  const lastWidth = strokeWidth(tool, stroke.size, last.pressure);
  ctx.beginPath();
  ctx.arc(last.x, last.y, Math.max(0.5, lastWidth / 2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderStrokes(canvas: HTMLCanvasElement | null, strokes: Stroke[]) {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  for (const stroke of strokes) drawStroke(ctx, stroke);
}

export const TracingCanvas = forwardRef<TracingCanvasHandle, Props>(function TracingCanvas(
  {
    guideText,
    guide,
    ariaLabel,
    onDrawn,
    onStrokeEnd,
    className,
    showToolbar = false,
    showGuide = true,
    animateGuide = false,
    initialTool = "pen",
    initialColor = DEFAULT_COLOR,
  },
  ref,
) {
  const resolvedGuide: TracingGuide = useMemo(
    () => guide ?? (guideText ? { kind: "text", text: guideText } : { kind: "none" }),
    [guide, guideText],
  );
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const guideSvgRef = useRef<SVGSVGElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const redoRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const drawingRef = useRef(false);
  const drawnRef = useRef(false);
  const replayTimerRef = useRef<number | null>(null);

  const [toolId, setToolId] = useState<DrawingToolId>(initialTool);
  const [color, setColor] = useState(initialColor);
  const [palette, setPalette] = useState(DEFAULT_PALETTE);
  const [texture, setTexture] = useState<PaperTextureId>("white");
  const [brushSize, setBrushSize] = useState(1);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoCount, setRedoCount] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);

  const tool = TOOL_BY_ID[toolId];
  const textureDef = TEXTURE_BY_ID[texture];
  const canUndo = strokes.length > 0;
  const canRedo = redoCount > 0;

  const announce = useCallback((message: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // Quiet mode should also silence automatic tool announcements. The explicit
    // "Hear" buttons still speak because the child asked for them directly.
    if (isChildSfxMuted()) return;
    try {
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = "en-GB";
      utterance.rate = 0.95;
      utterance.volume = 0.85;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore
    }
  }, []);

  const syncFromRefs = useCallback(() => {
    setStrokes([...strokesRef.current]);
    setRedoCount(redoRef.current.length);
  }, []);

  const redraw = useCallback(() => {
    renderStrokes(inkRef.current, strokesRef.current);
  }, []);

  useEffect(() => {
    const ctx = bgRef.current?.getContext("2d");
    if (ctx) drawPaper(ctx, texture);
  }, [texture]);

  useEffect(() => {
    redraw();
  }, [redraw, strokes]);

  useEffect(() => {
    return () => {
      if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
    };
  }, []);

  const stopReplay = useCallback(() => {
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setIsReplaying(false);
    redraw();
  }, [redraw]);

  const clear = useCallback(() => {
    stopReplay();
    strokesRef.current = [];
    redoRef.current = [];
    activeStrokeRef.current = null;
    drawingRef.current = false;
    drawnRef.current = false;
    syncFromRefs();
    renderStrokes(inkRef.current, []);
    playChildFeedback("tap");
  }, [stopReplay, syncFromRefs]);

  const undo = useCallback(() => {
    if (isReplaying) stopReplay();
    const last = strokesRef.current.pop();
    if (!last) return;
    redoRef.current.push(last);
    syncFromRefs();
    redraw();
    playChildFeedback("tap");
  }, [isReplaying, redraw, stopReplay, syncFromRefs]);

  const redo = useCallback(() => {
    if (isReplaying) stopReplay();
    const stroke = redoRef.current.pop();
    if (!stroke) return;
    strokesRef.current.push(stroke);
    syncFromRefs();
    redraw();
    playChildFeedback("tap");
  }, [isReplaying, redraw, stopReplay, syncFromRefs]);

  const replay = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
    setIsReplaying(true);
    renderStrokes(inkRef.current, []);
    const all = [...strokesRef.current];
    let strokeIndex = 0;
    let pointIndex = 1;

    const step = () => {
      if (strokeIndex >= all.length) {
        setIsReplaying(false);
        replayTimerRef.current = null;
        redraw();
        return;
      }
      const stroke = all[strokeIndex]!;
      const partial: Stroke = {
        ...stroke,
        points: stroke.points.slice(0, Math.max(1, pointIndex)),
      };
      const ctx = inkRef.current?.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        for (let i = 0; i < strokeIndex; i += 1) drawStroke(ctx, all[i]!);
        drawStroke(ctx, partial);
      }
      pointIndex += 2;
      if (pointIndex > stroke.points.length) {
        strokeIndex += 1;
        pointIndex = 1;
      }
      replayTimerRef.current = window.setTimeout(step, 16);
    };

    step();
  }, [redraw]);

  const scoreGuide = useCallback(async () => {
    const sourceSvg = guideSvgRef.current;
    const inkCanvas = inkRef.current;
    const sourceText = sourceSvg?.querySelector("text");
    const inkContext = inkCanvas?.getContext("2d");
    if (!sourceSvg || !sourceText || !inkCanvas || !inkContext) return 0;

    const svg = sourceSvg.cloneNode(true) as SVGSVGElement;
    const targetText = svg.querySelector("text");
    if (!targetText) return 0;
    svg.setAttribute("width", String(CANVAS_WIDTH));
    svg.setAttribute("height", String(CANVAS_HEIGHT));
    targetText.setAttribute("font-family", window.getComputedStyle(sourceText).fontFamily);
    targetText.setAttribute("stroke", "#000000");
    targetText.setAttribute("stroke-width", "28");
    targetText.setAttribute("stroke-dasharray", "none");
    targetText.setAttribute("stroke-linecap", "round");
    targetText.setAttribute("stroke-linejoin", "round");
    targetText.setAttribute("fill", "none");

    const imageUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }),
    );
    try {
      const guideImage = new Image();
      await new Promise<void>((resolve, reject) => {
        guideImage.onload = () => resolve();
        guideImage.onerror = () => reject(new Error("The tracing guide could not be checked."));
        guideImage.src = imageUrl;
      });

      const guideCanvas = document.createElement("canvas");
      guideCanvas.width = CANVAS_WIDTH;
      guideCanvas.height = CANVAS_HEIGHT;
      const guideContext = guideCanvas.getContext("2d", { willReadFrequently: true });
      if (!guideContext) throw new Error("Tracing is not supported by this browser.");
      guideContext.drawImage(guideImage, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const guidePixels = guideContext.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
      const inkPixels = inkContext.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
      const guideMask = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT);
      const drawingMask = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT);
      for (let pixel = 0; pixel < guideMask.length; pixel += 1) {
        guideMask[pixel] = guidePixels[pixel * 4 + 3]! > 16 ? 1 : 0;
        drawingMask[pixel] = inkPixels[pixel * 4 + 3]! > 16 ? 1 : 0;
      }

      return scoreTraceMasks(guideMask, drawingMask, CANVAS_WIDTH, CANVAS_HEIGHT);
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      clear,
      undo,
      redo,
      replay,
      scoreGuide,
      hasStrokes: () => strokesRef.current.length > 0,
      getStrokes: () => strokesRef.current.map((s) => ({ ...s, points: [...s.points] })),
    }),
    [clear, redo, replay, scoreGuide, undo],
  );

  const getPoint = useCallback((event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = inkRef.current;
    if (!canvas) return { x: 0, y: 0, pressure: 0.5, t: Date.now() };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * CANVAS_WIDTH) / rect.width,
      y: ((event.clientY - rect.top) * CANVAS_HEIGHT) / rect.height,
      pressure: getPressure(event),
      t: Date.now(),
    };
  }, []);

  const commitActiveStroke = useCallback(() => {
    const stroke = activeStrokeRef.current;
    activeStrokeRef.current = null;
    drawingRef.current = false;
    if (!stroke || stroke.points.length === 0) return;
    const next = [...strokesRef.current, stroke];
    if (next.length > MAX_HISTORY) next.shift();
    strokesRef.current = next;
    redoRef.current = [];
    syncFromRefs();
    onStrokeEnd?.(next.map((s) => ({ ...s, points: [...s.points] })));
  }, [onStrokeEnd, syncFromRefs]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (isReplaying) stopReplay();
      event.preventDefault();
      const canvas = inkRef.current;
      if (!canvas) return;
      canvas.setPointerCapture(event.pointerId);
      const point = getPoint(event);
      const stroke: Stroke = {
        id: uid(),
        tool: toolId,
        color: toolId === "eraser" ? "#000000" : color,
        size: brushSize,
        points: [point],
      };
      activeStrokeRef.current = stroke;
      drawingRef.current = true;
      if (!drawnRef.current) {
        drawnRef.current = true;
        onDrawn?.();
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        for (const existing of strokesRef.current) drawStroke(ctx, existing);
        drawStroke(ctx, stroke);
      }
    },
    [brushSize, color, getPoint, isReplaying, onDrawn, stopReplay, toolId],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current) return;
      const stroke = activeStrokeRef.current;
      const canvas = inkRef.current;
      if (!stroke || !canvas) return;
      const point = getPoint(event);
      const last = stroke.points[stroke.points.length - 1];
      if (last && pointDistance(last, point) < 1.5) return;
      stroke.points.push(point);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        for (const existing of strokesRef.current) drawStroke(ctx, existing);
        drawStroke(ctx, stroke);
      }
    },
    [getPoint],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (!drawingRef.current) return;
      commitActiveStroke();
    },
    [commitActiveStroke],
  );

  const guideNode = useMemo(() => {
    if (resolvedGuide.kind !== "text") return null;
    const text = resolvedGuide.text;
    return (
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center ${showGuide ? "" : "opacity-0"}`}
        aria-hidden="true"
      >
        <svg ref={guideSvgRef} aria-hidden="true" className="h-full w-full" viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}>
          <text
            x={CANVAS_WIDTH / 2}
            y={285}
            textAnchor="middle"
            fontSize={text.length > 8 ? 75 : text.length > 3 ? 125 : 310}
            fontWeight="700"
            fill="none"
            stroke={textureDef.guideColor}
            strokeDasharray="5 8"
            strokeWidth="5"
            style={{ fontFamily: "inherit" }}
          >
            {text}
          </text>
          {animateGuide && (
            <text
              x={CANVAS_WIDTH / 2}
              y={285}
              textAnchor="middle"
              fontSize={text.length > 8 ? 75 : text.length > 3 ? 125 : 310}
              fontWeight="700"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="8"
              strokeLinecap="round"
              className="letter-formation-stroke"
              style={{ fontFamily: "inherit" }}
            >
              {text}
            </text>
          )}
        </svg>
        <span
          className={cn(
            "absolute bottom-3 left-3 rounded bg-black/10 px-2 py-1 text-xs font-medium backdrop-blur-sm",
            textureDef.isDark ? "text-white/80" : "text-foreground/60",
          )}
        >
          <span className="mr-1 text-emerald-500">● 1</span>
          Follow the dotted guide
        </span>
      </div>
    );
  }, [animateGuide, resolvedGuide, showGuide, textureDef.guideColor, textureDef.isDark]);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative mx-auto aspect-[640/420] w-full max-w-2xl overflow-hidden rounded-xl border border-card-border shadow">
        <canvas
          ref={bgRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          aria-hidden="true"
          className="absolute inset-0 z-0 h-full w-full"
        />
        {guideNode}
        <canvas
          ref={inkRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          aria-label={ariaLabel}
          aria-keyshortcuts="Control+Z Meta+Z Control+Y Meta+Y"
          tabIndex={0}
          className="absolute inset-0 z-20 h-full w-full touch-none bg-transparent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/70"
          style={{ cursor: tool.cursor, backgroundColor: "transparent" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(event) => {
            if (!(event.metaKey || event.ctrlKey)) return;
            const key = event.key.toLowerCase();
            if (key === "z") {
              event.preventDefault();
              if (event.shiftKey) redo();
              else undo();
            } else if (key === "y") {
              event.preventDefault();
              redo();
            }
          }}
        />
      </div>

      {showToolbar ? (
        <div className="mx-auto max-w-2xl rounded-2xl border border-card-border bg-card/95 p-3 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Drawing tools">
            {DRAWING_TOOLS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-label={entry.label}
                aria-pressed={toolId === entry.id}
                onClick={() => {
                  setToolId(entry.id);
                  playChildFeedback("tap");
                  announce(`${entry.label} selected`);
                }}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-2 text-lg transition",
                  toolId === entry.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-card-border bg-background text-foreground hover:bg-foreground/5",
                )}
              >
                <span aria-hidden="true">{entry.icon}</span>
              </button>
            ))}

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                className="min-h-11 rounded-xl border border-card-border px-3 text-sm font-semibold disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                className="min-h-11 rounded-xl border border-card-border px-3 text-sm font-semibold disabled:opacity-40"
              >
                Redo
              </button>
              <button
                type="button"
                onClick={clear}
                className="min-h-11 rounded-xl border border-card-border px-3 text-sm font-semibold"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
              <span>Size</span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                aria-label="Brush size"
                className="w-28"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
              <span>Paper</span>
              <select
                value={texture}
                onChange={(e) => setTexture(e.target.value as PaperTextureId)}
                className="min-h-9 rounded-lg border border-card-border bg-background px-2 text-sm"
                aria-label="Paper texture"
              >
                {PAPER_TEXTURES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
              <span>Palette</span>
              <select
                value={palette}
                onChange={(e) => {
                  const next = e.target.value as keyof typeof COLOR_PALETTES;
                  setPalette(next);
                  const first = COLOR_PALETTES[next].colors[0];
                  if (first) setColor(first);
                }}
                className="min-h-9 rounded-lg border border-card-border bg-background px-2 text-sm"
                aria-label="Color palette"
              >
                {(Object.keys(COLOR_PALETTES) as Array<keyof typeof COLOR_PALETTES>).map((key) => (
                  <option key={key} value={key}>
                    {COLOR_PALETTES[key].label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={replay}
              disabled={strokes.length === 0 || isReplaying}
              className="ml-auto min-h-9 rounded-lg border border-card-border px-3 text-xs font-semibold disabled:opacity-40"
            >
              {isReplaying ? "Replaying…" : "Replay"}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2" aria-label="Colors">
            {COLOR_PALETTES[palette].colors.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={color === swatch}
                onClick={() => {
                  setColor(swatch);
                  if (toolId === "eraser") setToolId("pen");
                  playChildFeedback("tap");
                }}
                className={cn(
                  "size-8 rounded-full border-2 transition",
                  color === swatch ? "border-primary ring-2 ring-primary/30" : "border-card-border",
                )}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
});
