import type { PaperTextureId } from "./types";

export type PaperTexture = {
  id: PaperTextureId;
  label: string;
  background: string;
  pattern?: "lines" | "grid" | "dots";
  patternColor?: string;
  guideColor: string;
  isDark: boolean;
};

export const PAPER_TEXTURES: PaperTexture[] = [
  {
    id: "white",
    label: "White",
    background: "#ffffff",
    guideColor: "rgba(15, 23, 42, 0.28)",
    isDark: false,
  },
  {
    id: "lined",
    label: "Lined",
    background: "#fffef8",
    pattern: "lines",
    patternColor: "rgba(59, 130, 246, 0.18)",
    guideColor: "rgba(15, 23, 42, 0.24)",
    isDark: false,
  },
  {
    id: "grid",
    label: "Grid",
    background: "#fbfdff",
    pattern: "grid",
    patternColor: "rgba(148, 163, 184, 0.22)",
    guideColor: "rgba(15, 23, 42, 0.24)",
    isDark: false,
  },
  {
    id: "dots",
    label: "Dots",
    background: "#ffffff",
    pattern: "dots",
    patternColor: "rgba(148, 163, 184, 0.35)",
    guideColor: "rgba(15, 23, 42, 0.24)",
    isDark: false,
  },
  {
    id: "chalkboard",
    label: "Chalk",
    background: "#18322a",
    pattern: "dots",
    patternColor: "rgba(255, 255, 255, 0.07)",
    guideColor: "rgba(255, 255, 255, 0.32)",
    isDark: true,
  },
  {
    id: "sepia",
    label: "Sepia",
    background: "#f5ecd7",
    pattern: "lines",
    patternColor: "rgba(120, 53, 15, 0.12)",
    guideColor: "rgba(120, 53, 15, 0.28)",
    isDark: false,
  },
];

export const TEXTURE_BY_ID = Object.fromEntries(
  PAPER_TEXTURES.map((texture) => [texture.id, texture]),
) as Record<PaperTextureId, PaperTexture>;
