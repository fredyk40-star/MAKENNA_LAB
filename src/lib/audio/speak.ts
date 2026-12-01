export function speakText(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB"; // Matches Ghana's British English standard
  utterance.rate = 0.85;    // Slightly slower for young learners
  window.speechSynthesis.speak(utterance);
}

/**
 * Plays the uploaded MP3 if available; falls back to browser speech if missing or broken.
 */
export function playWordAudio(audioUrl: string | null | undefined, fallbackText: string) {
  if (!audioUrl) {
    speakText(fallbackText);
    return;
  }

  const audio = new Audio(audioUrl);
  audio.play().catch(() => {
    // If the file isn't found or browser blocks playback, speak the text instead
    speakText(fallbackText);
  });
}
