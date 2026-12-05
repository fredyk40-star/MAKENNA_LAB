/**
 * Small cache for hosted pronunciation recordings.
 *
 * Tapping the same word several times used to construct a new `Audio` object
 * per tap, which delayed playback and re-downloaded the clip. Reusing one
 * element per URL also lets the service worker serve a cached MP3 offline.
 */

const MAX_CACHED_CLIPS = 24;
const elements = new Map<string, HTMLAudioElement>();

export type AudioPlayback = { stop: () => void };

function getElement(url: string): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  let element = elements.get(url);
  if (!element) {
    element = new Audio(url);
    element.preload = "auto";
    elements.set(url, element);
    if (elements.size > MAX_CACHED_CLIPS) {
      const oldest = elements.keys().next().value;
      if (oldest && oldest !== url) {
        const stale = elements.get(oldest);
        if (stale) {
          stale.pause();
          stale.removeAttribute("src");
          stale.load();
        }
        elements.delete(oldest);
      }
    }
  }
  return element;
}

/** Warms the element cache without playing anything. */
export function preloadAudio(urls: readonly (string | null | undefined)[]): void {
  for (const url of urls) {
    if (url) getElement(url);
  }
}

export function playAudio(
  url: string,
  handlers: { onEnd?: () => void; onError?: () => void; onStart?: () => void } = {},
): AudioPlayback {
  const element = getElement(url);
  if (!element) {
    handlers.onError?.();
    return { stop: () => undefined };
  }

  element.onended = null;
  element.onerror = null;
  element.onabort = null;

  const cleanup = () => {
    element.onended = null;
    element.onerror = null;
  };

  element.onended = () => {
    cleanup();
    handlers.onEnd?.();
  };
  element.onerror = () => {
    cleanup();
    handlers.onError?.();
  };

  try {
    element.currentTime = 0;
  } catch {
    // No media loaded yet; play() will still start from the beginning.
  }

  const attempt = element.play();
  if (attempt && typeof attempt.catch === "function") {
    attempt.catch(() => {
      cleanup();
      handlers.onError?.();
    });
  } else {
    handlers.onStart?.();
  }

  return {
    stop: () => {
      cleanup();
      element.pause();
      try {
        element.currentTime = 0;
      } catch {
        // Element has no media yet.
      }
    },
  };
}
