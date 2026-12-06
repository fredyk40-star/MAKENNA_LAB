import { describe, expect, it } from "vitest";

import { splitSpeechText } from "@/lib/speech/chunking";
import { applySpeechRate } from "@/lib/speech/preferences";
import {
  bestVoiceFor,
  pickVoice,
  resolveSpeechLocale,
  type SpeechVoiceLike,
} from "@/lib/speech/voices";

const BRITISH: SpeechVoiceLike = { name: "Libby", lang: "en-GB", localService: true };
const AMERICAN: SpeechVoiceLike = { name: "Samantha", lang: "en-US", localService: true };
const NETWORK: SpeechVoiceLike = { name: "Cloud", lang: "en-GB", localService: false };
const AKAN: SpeechVoiceLike = { name: "Akan", lang: "ak-GH", localService: true };

describe("voice selection", () => {
  it("prefers an exact locale over another regional voice", () => {
    expect(bestVoiceFor("en-GB", [AMERICAN, BRITISH])).toBe(BRITISH);
    expect(bestVoiceFor("en-US", [BRITISH, AMERICAN])).toBe(AMERICAN);
  });

  it("prefers a local voice over a network voice for the same locale", () => {
    expect(bestVoiceFor("en-GB", [NETWORK, BRITISH])).toBe(BRITISH);
  });

  it("uses the device-default voice when multiple local voices match", () => {
    const alternate: SpeechVoiceLike = { name: "Alternate", lang: "en-GB", localService: true };
    const preferred: SpeechVoiceLike = { name: "Preferred", lang: "en-GB", localService: true, default: true };
    expect(pickVoice("en-GB", [alternate, preferred])).toBe(preferred);
  });

  it("matches a language without a region", () => {
    expect(bestVoiceFor("en", [AMERICAN, BRITISH])?.lang).toMatch(/^en-/);
  });

  it("falls back to English when a language has no installed voice", () => {
    expect(pickVoice("ak-GH", [AMERICAN, BRITISH])).toBe(BRITISH);
    expect(pickVoice("ak-GH", [])).toBeNull();
  });

  it("never selects a network voice for private on-device read-aloud", () => {
    expect(pickVoice("en-GB", [NETWORK])).toBeNull();
  });
});

describe("locale resolution", () => {
  it("keeps a locale that the device can actually speak", () => {
    expect(resolveSpeechLocale("ak-GH", [AKAN, BRITISH])).toEqual({
      locale: "ak-GH",
      usedFallback: false,
      available: true,
    });
    expect(resolveSpeechLocale("en-GB", [BRITISH])).toEqual({
      locale: "en-GB",
      usedFallback: false,
      available: true,
    });
  });

  it("reports a fallback when Ghanaian text will be read in English", () => {
    expect(resolveSpeechLocale("ak-GH", [BRITISH])).toEqual({
      locale: "en-GB",
      usedFallback: true,
      available: true,
    });
    expect(resolveSpeechLocale("gaa-GH", [AMERICAN])).toEqual({
      locale: "en-US",
      usedFallback: true,
      available: true,
    });
  });

  it("does not claim a fallback before voices have loaded", () => {
    expect(resolveSpeechLocale("dag-GH", [])).toEqual({
      locale: "dag-GH",
      usedFallback: false,
      available: false,
    });
  });
});

describe("long read-aloud chunking", () => {
  it("keeps short text as a single utterance", () => {
    expect(splitSpeechText("  Abena saw a star.  ")).toEqual(["Abena saw a star."]);
    expect(splitSpeechText("   ")).toEqual([]);
  });

  it("splits long text without losing or reordering words", () => {
    const text = Array.from({ length: 40 }, (_, index) => `Word${index} learned.`).join(" ");
    const chunks = splitSpeechText(text, 80);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(80);
    expect(chunks.join(" ")).toBe(text);
  });

  it("breaks a long unpunctuated sentence at word boundaries", () => {
    const chunks = splitSpeechText("count ".repeat(60).trim(), 60);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(60);
    expect(chunks.join(" ")).toBe("count ".repeat(60).trim());
  });
});

describe("speech rate preference", () => {
  it("scales the component's base rate and stays in a safe range", () => {
    expect(applySpeechRate(0.9, "normal")).toBe(0.9);
    expect(applySpeechRate(0.9, "slow")).toBeLessThan(0.9);
    expect(applySpeechRate(0.9, "fast")).toBeGreaterThan(0.9);
    expect(applySpeechRate(1.5, "fast")).toBe(1.6);
    expect(applySpeechRate(0.5, "slow")).toBe(0.5);
    expect(applySpeechRate(0.9, "unknown")).toBe(0.9);
  });
});
