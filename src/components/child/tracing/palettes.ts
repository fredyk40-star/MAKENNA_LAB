import type { PaletteId } from "./types";

export const COLOR_PALETTES: Record<PaletteId, { label: string; colors: string[] }> = {
  classic: {
    label: "Classic",
    colors: [
      "#1e3a8a",
      "#ef4444",
      "#f97316",
      "#f59e0b",
      "#22c55e",
      "#06b6d4",
      "#3b82f6",
      "#8b5cf6",
      "#ec4899",
      "#111827",
      "#ffffff",
    ],
  },
  pastel: {
    label: "Pastel",
    colors: [
      "#93c5fd",
      "#fca5a5",
      "#fdba74",
      "#fde68a",
      "#86efac",
      "#67e8f9",
      "#c4b5fd",
      "#f9a8d4",
      "#d1d5db",
      "#ffffff",
    ],
  },
  ghana: {
    label: "Ghana",
    colors: [
      "#ce1126",
      "#fcd116",
      "#006b3f",
      "#000000",
      "#ffffff",
      "#8b4513",
      "#1e3a8a",
    ],
  },
};

export const DEFAULT_PALETTE: PaletteId = "classic";
export const DEFAULT_COLOR = COLOR_PALETTES.classic.colors[0]!;
