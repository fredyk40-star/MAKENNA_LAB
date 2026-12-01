import { describe, expect, it } from "vitest";

import {
  getAkanSymbolByIndex,
  queryAkanSymbols,
  TOTAL_AKAN_SYMBOLS,
} from "@/constants/akan-symbols-catalog";
import {
  ALPHABET_QUESTION_BANK,
  buildUnifiedWordBank,
  TOTAL_ALPHABET_BANK_WORDS,
} from "@/constants/alphabet-question-bank";
import {
  getDiscoveryExpeditionByIndex,
  queryDiscoveryExpeditions,
  TOTAL_DISCOVERY_ITEMS,
} from "@/constants/discovery-catalog";
import {
  PHONEME_POP_QUESTIONS,
  TOTAL_PHONEME_POP_QUESTIONS,
} from "@/constants/phoneme-pop-bank";
import {
  getStickerByIndex,
  queryStickers,
  TOTAL_STICKERS,
} from "@/constants/stickers-catalog";
import { isCorrectDiscoveryAnswer } from "@/lib/discovery-world";

describe("Expanded child learning catalogs and question banks", () => {
  it("provides 10,000 unique stickers with working search and pagination", () => {
    expect(TOTAL_STICKERS).toBe(10_000);
    const first = getStickerByIndex(0);
    const last = getStickerByIndex(9999);
    expect(first.id).not.toBe(last.id);
    expect(first.label).not.toBe(last.label);

    const page1 = queryStickers({ page: 1, pageSize: 20 });
    expect(page1.total).toBe(10_000);
    expect(page1.items).toHaveLength(20);
  });

  it("provides 10,000 Discovery World items and validates answers server-side", () => {
    expect(TOTAL_DISCOVERY_ITEMS).toBe(10_000);
    const sample = getDiscoveryExpeditionByIndex(4321);
    expect(sample.question.choices).toContain(sample.question.answer);
    expect(isCorrectDiscoveryAnswer(sample.id, sample.question.answer)).toBe(true);
    expect(isCorrectDiscoveryAnswer(sample.id, "__wrong__")).toBe(false);

    const filtered = queryDiscoveryExpeditions({ domain: "Space & Sky", page: 1, pageSize: 10 });
    expect(filtered.total).toBe(1000);
    expect(filtered.items.every((item) => item.domain === "Space & Sky")).toBe(true);
  });

  it("provides 10,000 Akan cultural symbols with virtue filtering", () => {
    expect(TOTAL_AKAN_SYMBOLS).toBe(10_000);
    const first = getAkanSymbolByIndex(0);
    const mid = getAkanSymbolByIndex(5000);
    expect(first.id).not.toBe(mid.id);

    const res = queryAkanSymbols({ search: "Sankofa", page: 1, pageSize: 10 });
    expect(res.total).toBeGreaterThanOrEqual(200);
    expect(res.items[0]?.name).toContain("Sankofa");
  });

  it("provides at least 520 A-Z words across all 26 letters and merges with DB words", () => {
    expect(TOTAL_ALPHABET_BANK_WORDS).toBeGreaterThanOrEqual(520);
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((u) => ({
      id: `letter-${u}`,
      uppercase: u,
    }));
    const merged = buildUnifiedWordBank(letters, [
      { id: "db-1", letterId: "letter-A", word: "Apple", imageUrl: "/img/apple.png", audioUrl: null },
    ]);
    expect(merged.length).toBeGreaterThanOrEqual(520);
    expect(merged.find((w) => w.id === "db-1")?.imageUrl).toBe("/img/apple.png");
  });

  it("provides over 500 diverse Phoneme Pop questions across all 6 question kinds", () => {
    expect(TOTAL_PHONEME_POP_QUESTIONS).toBeGreaterThan(500);
    const kinds = new Set(PHONEME_POP_QUESTIONS.map((q) => q.kind));
    expect(kinds.size).toBe(6);
    expect(PHONEME_POP_QUESTIONS.every((q) => q.distractors.length >= 3)).toBe(true);
  });

  it("covers all 26 letters in the alphabet question bank", () => {
    const distinctLetters = new Set(ALPHABET_QUESTION_BANK.map((entry) => entry.letter));
    expect(distinctLetters.size).toBe(26);
  });
});
