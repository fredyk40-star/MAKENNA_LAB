import type { KgLevelId } from "@/lib/kg/curriculum";

export type KgActivityModeId =
  | "listen_tap"
  | "pronounce_speak"
  | "trace_write"
  | "match_sort"
  | "build_spell"
  | "mini_quiz";

export type KgActivityMode = {
  id: KgActivityModeId;
  label: string;
  shortLabel: string;
  description: string;
  glyph: string;
};

/** The six reusable interaction modes used across the KG lab. */
export const KG_ACTIVITY_MODES: Record<KgActivityModeId, KgActivityMode> = {
  listen_tap: {
    id: "listen_tap",
    label: "Listen & Tap",
    shortLabel: "Listen",
    description: "Hear a sound and tap what you heard.",
    glyph: "🎧",
  },
  pronounce_speak: {
    id: "pronounce_speak",
    label: "Pronounce & Speak",
    shortLabel: "Speak",
    description: "Say it out loud and listen to yourself.",
    glyph: "🎤",
  },
  trace_write: {
    id: "trace_write",
    label: "Trace & Write",
    shortLabel: "Trace",
    description: "Follow the dots with your finger or pencil.",
    glyph: "✏️",
  },
  match_sort: {
    id: "match_sort",
    label: "Match & Sort",
    shortLabel: "Match",
    description: "Pair pictures and put them into groups.",
    glyph: "🧩",
  },
  build_spell: {
    id: "build_spell",
    label: "Build & Spell",
    shortLabel: "Spell",
    description: "Put letters together to make words.",
    glyph: "🔤",
  },
  mini_quiz: {
    id: "mini_quiz",
    label: "Mini-Quiz & Rewards",
    shortLabel: "Quiz",
    description: "Answer, celebrate and earn stars.",
    glyph: "⭐",
  },
};

/**
 * Younger KG1 learners use the four concrete modes first. Speaking and letter
 * building are introduced in KG2, where the blueprint expects phonics and CVC
 * word work.
 */
export const KG_LEVEL_MODES: Record<KgLevelId, KgActivityModeId[]> = {
  kg1: ["listen_tap", "trace_write", "match_sort", "mini_quiz"],
  kg2: ["listen_tap", "pronounce_speak", "trace_write", "match_sort", "build_spell", "mini_quiz"],
};

export function kgModesForLevel(level: KgLevelId): KgActivityMode[] {
  return KG_LEVEL_MODES[level].map((id) => KG_ACTIVITY_MODES[id]);
}
