import { normaliseAnswer } from "@/lib/assessment/normalize";
import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Pronounce & Speak practice content.
 *
 * These are blueprint-derived speaking prompts, not graded assessments. The
 * browser may use the device speech recogniser to give advisory feedback, but
 * the transcript and any match result stay local. Nothing is recorded,
 * uploaded, stored or sent to Gemini, and no XP, stars or lesson progress is
 * granted. KG2 uses this mode for phonics, CVC and early sight-word work.
 */
export type KgPronounceItem = {
  id: string;
  label: string;
  spoken: string;
  hint: string;
  /** A reviewed recording, when one exists; otherwise the device voice reads it. */
  audioUrl: string | null;
};

/**
 * Single words and letter names that ship a recorded pronunciation in
 * `public/audio`. Anything not listed falls back to on-device speech, so a
 * missing recording never produces a broken button or a 404 on every tap.
 */
const HOSTED_AUDIO_WORDS = new Set([
  "a", "b", "c", "g", "h", "i",
  "sun", "map", "rat", "pen", "cat", "hat",
  "dog", "big", "mat", "ten", "hen",
  "the", "and", "go", "you", "we",
]);

export function pronounceAudioUrl(spoken: string): string | null {
  const slug = spoken.trim().toLowerCase();
  return HOSTED_AUDIO_WORDS.has(slug) ? `/audio/${slug}.mp3` : null;
}

export type KgPronounceRound = {
  id: string;
  instruction: string;
  items: KgPronounceItem[];
};

export type KgPronounceSession = {
  id: string;
  title: string;
  rounds: KgPronounceRound[];
};

type ItemInput = readonly [label: string, spoken: string, hint: string];

function round(id: string, instruction: string, items: readonly ItemInput[]): KgPronounceRound {
  return {
    id,
    instruction,
    items: items.map(([label, spoken, hint], index) => ({
      id: `${id}-p${index + 1}`,
      label,
      spoken,
      hint,
      audioUrl: pronounceAudioUrl(spoken),
    })),
  };
}

const BANKS: Record<KgLevelId, Record<string, Record<string, KgPronounceRound[]>>> = {
  kg1: {},
  kg2: {
    "language-literacy": {
      "Uppercase/lowercase matching": [
        round("case-a", "Say the letter name.", [
          ["A", "A", "Say the big letter A."],
          ["B", "B", "Say the big letter B."],
          ["C", "C", "Say the big letter C."],
        ]),
        round("case-b", "Say the letter name.", [
          ["G", "G", "Say the big letter G."],
          ["H", "H", "Say the big letter H."],
          ["I", "I", "Say the big letter I."],
        ]),
      ],
      "Phonics blending": [
        round("blend-a", "Say each sound, then say the whole word.", [
          ["s + un", "sun", "s … un … sun"],
          ["m + ap", "map", "m … ap … map"],
          ["r + at", "rat", "r … at … rat"],
        ]),
        round("blend-b", "Say each sound, then say the whole word.", [
          ["p + en", "pen", "p … en … pen"],
          ["c + at", "cat", "c … at … cat"],
          ["h + at", "hat", "h … at … hat"],
        ]),
      ],
      "CVC words": [
        round("cvc-a", "Say the three sounds, then say the word.", [
          ["c a t", "cat", "c … a … t … cat"],
          ["p e n", "pen", "p … e … n … pen"],
          ["d o g", "dog", "d … o … g … dog"],
        ]),
        round("cvc-b", "Say the three sounds, then say the word.", [
          ["s u n", "sun", "s … u … n … sun"],
          ["m a p", "map", "m … a … p … map"],
          ["b i g", "big", "b … i … g … big"],
        ]),
      ],
      "Word families": [
        round("family-a", "Say the words in the at family.", [
          ["cat", "cat", "c … at … cat"],
          ["hat", "hat", "h … at … hat"],
          ["mat", "mat", "m … at … mat"],
        ]),
        round("family-b", "Say the words in the en family.", [
          ["pen", "pen", "p … en … pen"],
          ["ten", "ten", "t … en … ten"],
          ["hen", "hen", "h … en … hen"],
        ]),
      ],
      "Sight words": [
        round("sight-a", "Say the sight word.", [
          ["the", "the", "Say the word the."],
          ["and", "and", "Say the word and."],
          ["go", "go", "Say the word go."],
        ]),
        round("sight-b", "Say the sight word.", [
          ["I", "I", "Say the word I."],
          ["you", "you", "Say the word you."],
          ["we", "we", "Say the word we."],
        ]),
      ],
      "Simple sentences and comprehension": [
        round("sentence-a", "Say the whole sentence.", [
          ["I see a cat.", "I see a cat", "I … see … a … cat."],
          ["The dog is big.", "The dog is big", "The … dog … is … big."],
        ]),
      ],
    },
  },
};

const SESSION_ROUND_COUNT = 2;

/** Topic indexes that have a ready Pronounce & Speak round. */
export function pronounceSpeakTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/** Builds a deterministic session, or null when the topic has no reviewed prompt. */
export function buildPronounceSpeakSession(
  levelId: KgLevelId,
  areaId: string,
  topicIndex: number,
): KgPronounceSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = `${levelId}-${areaId}-${topicIndex}`;
  return {
    id: sessionId,
    title: `Pronounce & Speak · ${topic}`,
    rounds: bank.slice(0, SESSION_ROUND_COUNT).map((item, index) => ({
      ...item,
      id: `${sessionId}-${index}`,
    })),
  };
}

export type SpeakFeedback = "match" | "close" | "try_again" | "no_speech";

/**
 * Local, advisory comparison only. This never leaves the browser and never
 * becomes a score, reward or curriculum-mastery claim.
 */
export function evaluateSpokenAttempt(transcript: string, expected: string): SpeakFeedback {
  const heard = normaliseAnswer(transcript);
  const target = normaliseAnswer(expected);
  if (!heard) return "no_speech";
  if (heard === target) return "match";
  if (target.length >= 2 && heard.length >= 1 && (target.includes(heard) || heard.includes(target))) return "close";
  return "try_again";
}
