/**
 * Splits long read-aloud text into utterance-sized pieces.
 *
 * Chrome can drop a single long `SpeechSynthesisUtterance` after roughly
 * fifteen seconds, cutting narration off mid-sentence. Speaking the text as a
 * short queue keeps long lesson paragraphs and story pages audible.
 */

export const SPEECH_CHUNK_LENGTH = 180;

export function splitSpeechText(text: string, maxLength = SPEECH_CHUNK_LENGTH): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLength) return [clean];

  const chunks: string[] = [];
  let current = "";

  const push = (piece: string) => {
    if (!piece) return;
    chunks.push(piece);
  };

  // Prefer sentence boundaries, then fall back to word boundaries for a
  // sentence that is longer than one chunk.
  for (const sentence of clean.match(/[^.!?]+[.!?]*\s*/g) ?? [clean]) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxLength) {
      push(current);
      current = "";
      for (const word of trimmed.split(" ")) {
        if (!current) {
          current = word;
        } else if (current.length + 1 + word.length <= maxLength) {
          current = `${current} ${word}`;
        } else {
          push(current);
          current = word;
        }
      }
      continue;
    }

    if (!current) {
      current = trimmed;
    } else if (current.length + 1 + trimmed.length <= maxLength) {
      current = `${current} ${trimmed}`;
    } else {
      push(current);
      current = trimmed;
    }
  }

  push(current);
  return chunks;
}
