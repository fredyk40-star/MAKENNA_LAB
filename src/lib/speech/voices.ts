/**
 * Device voice selection.
 *
 * `utterance.lang` alone does not guarantee that a browser uses a matching
 * voice: many devices silently fall back to their default voice, which reads
 * Twi or Ga text with English pronunciation. These helpers pick the closest
 * installed voice and report when a locale had to fall back to English so the
 * UI can be honest about it.
 */

export type SpeechVoiceLike = {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
};

export type SpeechLocaleResolution = {
  locale: string;
  /** True when no voice exists for the requested locale and English is used. */
  usedFallback: boolean;
};

const ENGLISH_FALLBACK = "en-GB";

export function normaliseLocale(value: string): string {
  return value.trim().replace(/_/g, "-").toLowerCase();
}

function languageBase(value: string): string {
  return normaliseLocale(value).split("-")[0] ?? "";
}

function matchRank(voice: SpeechVoiceLike, locale: string): number {
  const target = normaliseLocale(locale);
  const voiceLocale = normaliseLocale(voice.lang);
  if (voiceLocale === target) return 0;
  if (languageBase(voiceLocale) === languageBase(target)) return 1;
  return -1;
}

/** Best installed voice for a locale, preferring local, then default voices. */
export function bestVoiceFor(locale: string, voices: readonly SpeechVoiceLike[]): SpeechVoiceLike | null {
  let best: SpeechVoiceLike | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const voice of voices) {
    const rank = matchRank(voice, locale);
    if (rank < 0) continue;
    // Exact locale beats a same-language regional voice; local beats network;
    // the browser default wins ties.
    const score = rank * 100 + (voice.localService ? 0 : 10) + (voice.default ? 0 : 1);
    if (score < bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

export function pickVoice(locale: string, voices: readonly SpeechVoiceLike[]): SpeechVoiceLike | null {
  return (
    bestVoiceFor(locale, voices) ??
    bestVoiceFor(ENGLISH_FALLBACK, voices) ??
    bestVoiceFor("en", voices) ??
    null
  );
}

/**
 * Resolves the locale the browser will actually speak. When no voice exists
 * for a Ghanaian language the app speaks in British English and flags the
 * fallback instead of pretending the device can read Twi.
 */
export function resolveSpeechLocale(
  locale: string,
  voices: readonly SpeechVoiceLike[],
): SpeechLocaleResolution {
  if (voices.length === 0) return { locale, usedFallback: false };

  const direct = bestVoiceFor(locale, voices);
  if (direct) return { locale: direct.lang, usedFallback: false };

  const english = bestVoiceFor(ENGLISH_FALLBACK, voices) ?? bestVoiceFor("en", voices);
  if (english) return { locale: english.lang, usedFallback: true };

  return { locale, usedFallback: false };
}

export function voiceLabel(voice: SpeechVoiceLike): string {
  return `${voice.name} (${voice.lang})`;
}
