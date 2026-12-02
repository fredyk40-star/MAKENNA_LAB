/**
 * Pure helpers for the Story Reader's Story Time mode.
 *
 * Narration timing is estimated from the text so the reader still advances
 * when neither a page MP3 nor the Web Speech API is available.
 */

/** A calm, child-friendly pace roughly matching the recorded page narrations. */
const WORDS_PER_MINUTE = 145;

/** Quiet beat after narration so the child can look at the picture. */
export const STORY_PAGE_DWELL_MS = 800;

/** Beat before narration starts after a page slide. */
export const STORY_NARRATION_DELAY_MS = 260;

/** How long the end card waits before it is safe to show the quiz button. */
export const STORY_END_REVEAL_MS = 700;

export function storyWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function estimateNarrationMs(text: string): number {
  const words = storyWords(text).length;
  const spoken = Math.round((words / WORDS_PER_MINUTE) * 60_000);
  return Math.max(2_200, spoken + 500);
}

export function wordIndexForProgress(words: string[], progress: number): number | null {
  if (words.length === 0) return null;
  const clamped = Math.min(1, Math.max(0, progress));
  return Math.min(words.length - 1, Math.floor(clamped * words.length));
}

/**
 * Maps a SpeechSynthesis `onboundary` character offset to the word being
 * spoken. Browsers normally report the start of a word, but some report a
 * position inside it, so the offset resolves to the word it falls within.
 */
export function wordIndexForCharIndex(text: string, charIndex: number): number | null {
  const matches = [...text.matchAll(/\S+/g)];
  if (matches.length === 0) return null;
  const target = Math.max(0, charIndex);
  let result = 0;
  for (let index = 0; index < matches.length; index += 1) {
    const start = matches[index]!.index ?? 0;
    if (target < start) break;
    result = index;
  }
  return result;
}

export function nextStoryPageIndex(pageIndex: number, pageCount: number): number {
  return Math.min(Math.max(pageIndex + 1, 0), Math.max(0, pageCount - 1));
}

export function previousStoryPageIndex(pageIndex: number, pageCount: number): number {
  return Math.min(Math.max(pageIndex - 1, 0), Math.max(0, pageCount - 1));
}
