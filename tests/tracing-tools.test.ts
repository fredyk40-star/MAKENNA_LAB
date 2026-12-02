import { describe, expect, it } from "vitest";

import { COLOR_PALETTES, DEFAULT_COLOR } from "@/components/child/tracing/palettes";
import { PAPER_TEXTURES } from "@/components/child/tracing/textures";
import { DRAWING_TOOLS, TOOL_BY_ID } from "@/components/child/tracing/tools";

describe("tracing tools", () => {
  it("provides the full child-friendly tool set", () => {
    expect(DRAWING_TOOLS.map((tool) => tool.id)).toEqual([
      "pen",
      "pencil",
      "crayon",
      "marker",
      "brush",
      "chalk",
      "highlighter",
      "eraser",
    ]);
    expect(Object.keys(TOOL_BY_ID)).toHaveLength(DRAWING_TOOLS.length);
  });

  it("keeps every tool drawable and unique", () => {
    for (const tool of DRAWING_TOOLS) {
      expect(tool.baseWidth).toBeGreaterThan(0);
      expect(tool.sizeMultiplier).toBeGreaterThan(0);
      expect(tool.minAlpha).toBeGreaterThan(0);
      expect(tool.maxAlpha).toBeGreaterThanOrEqual(tool.minAlpha);
      expect(tool.maxAlpha).toBeLessThanOrEqual(1);
      expect(TOOL_BY_ID[tool.id]).toBe(tool);
    }
  });

  it("ships distinct colour palettes with a valid default", () => {
    for (const palette of Object.values(COLOR_PALETTES)) {
      expect(palette.colors.length).toBeGreaterThanOrEqual(7);
      expect(new Set(palette.colors).size).toBe(palette.colors.length);
    }
    expect(COLOR_PALETTES.classic.colors).toContain(DEFAULT_COLOR);
  });

  it("renders every paper texture with a readable guide colour", () => {
    expect(PAPER_TEXTURES.map((texture) => texture.id)).toEqual([
      "white",
      "lined",
      "grid",
      "dots",
      "chalkboard",
      "sepia",
    ]);
    for (const texture of PAPER_TEXTURES) {
      expect(texture.background).toMatch(/^#/);
      expect(texture.guideColor.length).toBeGreaterThan(0);
    }
  });
});
