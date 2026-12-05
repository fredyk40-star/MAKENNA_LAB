import { describe, expect, it } from "vitest";

import { KG_LEVELS } from "@/lib/kg/curriculum";
import {
  buildPronounceSpeakSession,
  evaluateSpokenAttempt,
  pronounceAudioUrl,
  pronounceSpeakTopicIndexes,
} from "@/lib/kg/pronounce-speak";

describe("KG Pronounce & Speak sessions", () => {
  it("only builds KG2 sessions for ready topics", () => {
    expect(pronounceSpeakTopicIndexes("kg1", "language-literacy")).toEqual([]);
    expect(buildPronounceSpeakSession("kg1", "language-literacy", 3)).toBeNull();

    const indexes = pronounceSpeakTopicIndexes("kg2", "language-literacy");
    expect(indexes.length).toBeGreaterThan(0);
    const session = buildPronounceSpeakSession("kg2", "language-literacy", indexes[0]!);
    expect(session).not.toBeNull();
    expect(session).toEqual(buildPronounceSpeakSession("kg2", "language-literacy", indexes[0]!));
    expect(session!.title).toBe(
      `Pronounce & Speak · ${KG_LEVELS.kg2.areas[0]!.topics[indexes[0]!]}`,
    );
  });

  it("returns null for unknown areas and invalid indexes", () => {
    expect(buildPronounceSpeakSession("kg2", "missing-area", 0)).toBeNull();
    expect(buildPronounceSpeakSession("kg2", "language-literacy", -1)).toBeNull();
    expect(buildPronounceSpeakSession("kg2", "language-literacy", 999)).toBeNull();
    expect(buildPronounceSpeakSession("kg2", "language-literacy", 1.5)).toBeNull();
  });

  it("uses unique item ids and non-empty spoken targets", () => {
    for (const area of KG_LEVELS.kg2.areas) {
      for (const index of pronounceSpeakTopicIndexes("kg2", area.id)) {
        const session = buildPronounceSpeakSession("kg2", area.id, index)!;
        const ids = new Set<string>();
        for (const round of session.rounds) {
          for (const item of round.items) {
            expect(ids.has(item.id)).toBe(false);
            ids.add(item.id);
            expect(item.label.trim().length).toBeGreaterThan(0);
            expect(item.spoken.trim().length).toBeGreaterThan(0);
            expect(item.hint.trim().length).toBeGreaterThan(0);
            expect(round.instruction.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe("hosted pronunciation audio", () => {
  it("maps only reviewed single words to recordings", () => {
    expect(pronounceAudioUrl("cat")).toBe("/audio/cat.mp3");
    expect(pronounceAudioUrl(" I ")).toBe("/audio/i.mp3");
    expect(pronounceAudioUrl("I see a cat")).toBeNull();
    expect(pronounceAudioUrl("not-a-word")).toBeNull();
  });

  it("attaches an audio URL to matching session items", () => {
    const items = pronounceSpeakTopicIndexes("kg2", "language-literacy").flatMap((index) =>
      buildPronounceSpeakSession("kg2", "language-literacy", index)!.rounds.flatMap(
        (round) => round.items,
      ),
    );
    expect(items.some((item) => item.audioUrl === "/audio/cat.mp3")).toBe(true);
  });
});

describe("local spoken feedback", () => {
  it("accepts case, whitespace and punctuation differences", () => {
    expect(evaluateSpokenAttempt("Cat", "cat")).toBe("match");
    expect(evaluateSpokenAttempt("  cat.  ", "cat")).toBe("match");
    expect(evaluateSpokenAttempt("I see a cat.", "I see a cat")).toBe("match");
  });

  it("reports empty, close and wrong attempts without grading", () => {
    expect(evaluateSpokenAttempt("   ", "cat")).toBe("no_speech");
    expect(evaluateSpokenAttempt("c", "cat")).toBe("close");
    expect(evaluateSpokenAttempt("dog", "cat")).toBe("try_again");
  });
});
