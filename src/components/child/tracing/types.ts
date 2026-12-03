export type Point = { x: number; y: number; pressure: number; t: number };

export type DrawingToolId =
  | "pen"
  | "pencil"
  | "crayon"
  | "marker"
  | "brush"
  | "chalk"
  | "highlighter"
  | "eraser";

export type PaperTextureId = "white" | "lined" | "grid" | "dots" | "chalkboard" | "sepia";

export type PaletteId = "classic" | "pastel" | "ghana";

export type Stroke = {
  id: string;
  tool: DrawingToolId;
  color: string;
  size: number;
  points: Point[];
};

export type DrawingTool = {
  id: DrawingToolId;
  label: string;
  icon: string;
  cursor: string;
  baseWidth: number;
  sizeMultiplier: number;
  pressureAffectsWidth: boolean;
  pressureAffectsAlpha: boolean;
  minAlpha: number;
  maxAlpha: number;
  composite: GlobalCompositeOperation;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  shadowBlur: number;
};

export type TracingCanvasHandle = {
  clear: () => void;
  undo: () => void;
  redo: () => void;
  replay: () => void;
  scoreGuide: () => Promise<number>;
  hasStrokes: () => boolean;
  getStrokes: () => Stroke[];
};

export type TracingGuide =
  | { kind: "text"; text: string }
  | { kind: "none" };
