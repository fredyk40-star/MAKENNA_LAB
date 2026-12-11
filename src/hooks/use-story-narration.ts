"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getInstalledVoices } from "@/lib/speech/engine";
import { splitSpeechText } from "@/lib/speech/chunking";
import { applySpeechRate, getSpeechPreferencesSnapshot } from "@/lib/speech/preferences";
import { pickVoice } from "@/lib/speech/voices";
import {
  STORY_NARRATION_DELAY_MS,
  STORY_PAGE_DWELL_MS,
  estimateNarrationMs,
  storyWords,
  wordIndexForCharIndex,
  wordIndexForProgress,
} from "@/lib/stories/narration";

export type StoryNarrationSource = "audio" | "speech" | "timer";

type StartOptions = {
  /** Start now instead of waiting for the page-turn animation (used on taps). */
  immediate?: boolean;
};

type UseStoryNarrationOptions = {
  /** Called after a page finishes narrating and the quiet dwell has passed. */
  onFinished: () => void;
};

/**
 * One audio element is shared by every page and every mount of the reader.
 * Browsers grant autoplay permission to an element unlocked by a tap, and
 * reusing the same element lets later pages start without another gesture.
 */
let sharedAudio: HTMLAudioElement | null = null;

function getStoryAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = "auto";
  }
  return sharedAudio;
}

/**
 * Narrates one story page at a time and reports word-level progress.
 *
 * The playback order is: recorded page MP3 → browser speech synthesis →
 * a timed fallback. The fallback keeps a story moving even when a recording is
 * missing and the browser has no voices, so Story Time can never stall.
 */
export function useStoryNarration({ onFinished }: UseStoryNarrationOptions) {
  const [progress, setProgress] = useState(0);
  const [wordIndex, setWordIndex] = useState<number | null>(null);
  const [source, setSource] = useState<StoryNarrationSource | null>(null);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);

  const sessionRef = useRef(0);
  const wordsRef = useRef<string[]>([]);
  const mutedRef = useRef(false);
  const progressRef = useRef(0);
  const boundaryRef = useRef(false);
  const completedRef = useRef(false);
  const startTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const dwellTimerRef = useRef<number | null>(null);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  const clearTimers = useCallback(() => {
    if (startTimerRef.current !== null) {
      window.clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (dwellTimerRef.current !== null) {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const stopInternal = useCallback(
    (reset: boolean) => {
      sessionRef.current += 1;
      clearTimers();

      const audio = sharedAudio;
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        audio.ontimeupdate = null;
        audio.pause();
        try {
          audio.currentTime = 0;
        } catch {
          // The element has no media loaded yet.
        }
      }

      if (
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        (window.speechSynthesis.speaking || window.speechSynthesis.pending)
      ) {
        window.speechSynthesis.cancel();
      }

      if (reset) {
        progressRef.current = 0;
        setProgress(0);
        setWordIndex(null);
        setSource(null);
      }
    },
    [clearTimers],
  );

  const reportProgress = useCallback((value: number) => {
    progressRef.current = value;
    setProgress(value);
  }, []);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearPlaybackTimers();

    reportProgress(1);
    setWordIndex(wordsRef.current.length > 0 ? wordsRef.current.length - 1 : null);

    const session = sessionRef.current;
    dwellTimerRef.current = window.setTimeout(() => {
      dwellTimerRef.current = null;
      if (sessionRef.current !== session) return;
      setSource(null);
      setWordIndex(null);
      onFinishedRef.current();
    }, STORY_PAGE_DWELL_MS);
  }, [clearPlaybackTimers, reportProgress]);

  const runTimer = useCallback(
    (session: number, totalMs: number, fromProgress = 0) => {
      const base = Math.min(0.95, Math.max(0, fromProgress));
      const remainingMs = Math.max(600, Math.round(totalMs * (1 - base)));
      const startedAt = performance.now();

      clearPlaybackTimers();
      setSource("timer");
      tickTimerRef.current = window.setInterval(() => {
        if (sessionRef.current !== session) return;
        const elapsed = performance.now() - startedAt;
        const next = Math.min(1, base + (1 - base) * (elapsed / remainingMs));
        reportProgress(next);
        setWordIndex(wordIndexForProgress(wordsRef.current, next));
      }, 120);

      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        if (sessionRef.current !== session) return;
        finish();
      }, remainingMs);
    },
    [clearPlaybackTimers, finish, reportProgress],
  );

  const runSpeech = useCallback(
    (session: number, text: string, totalMs: number) => {
      // A child who turned read-aloud off still gets the timed page turn, but
      // no voice — the same rule every other Listen control follows.
      const preferences = getSpeechPreferencesSnapshot();
      const synth =
        typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
      if (!preferences.enabled || !synth || typeof SpeechSynthesisUtterance === "undefined") {
        setSpeechUnavailable(true);
        runTimer(session, totalMs, progressRef.current);
        return;
      }

      const chunks = splitSpeechText(text);
      const voice = pickVoice("en-GB", getInstalledVoices());
      if (!voice) {
        setSpeechUnavailable(true);
        runTimer(session, totalMs, progressRef.current);
        return;
      }

      setSpeechUnavailable(false);
      setSource("speech");
      boundaryRef.current = false;
      const startedAt = performance.now();

      clearPlaybackTimers();
      tickTimerRef.current = window.setInterval(() => {
        if (sessionRef.current !== session) return;
        const next = Math.min(1, (performance.now() - startedAt) / totalMs);
        reportProgress(next);
        if (!boundaryRef.current) {
          setWordIndex(wordIndexForProgress(wordsRef.current, next));
        }
      }, 140);

      // Safety net for browsers that never fire `onend` after a long utterance.
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        if (sessionRef.current !== session) return;
        finish();
      }, Math.round(totalMs * 1.5) + 3_000);

      const rate = applySpeechRate(0.85, preferences.rate);
      let chunkIndex = 0;
      let wordOffset = 0;

      // Speak short utterances in order: Chrome can drop a single long
      // utterance after about fifteen seconds.
      const speakChunk = () => {
        if (completedRef.current || sessionRef.current !== session) return;
        if (chunkIndex >= chunks.length) {
          finish();
          return;
        }

        const chunk = chunks[chunkIndex]!;
        const startWord = wordOffset;
        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.lang = voice.lang;
        utterance.voice = voice as SpeechSynthesisVoice;
        utterance.rate = rate;
        utterance.pitch = 1.03;
        utterance.onboundary = (event) => {
          if (completedRef.current || sessionRef.current !== session) return;
          if (event.name && event.name !== "word") return;
          boundaryRef.current = true;
          const withinChunk = wordIndexForCharIndex(chunk, event.charIndex);
          if (withinChunk !== null) setWordIndex(startWord + withinChunk);
        };
        utterance.onend = () => {
          if (completedRef.current || sessionRef.current !== session) return;
          chunkIndex += 1;
          wordOffset = startWord + storyWords(chunk).length;
          speakChunk();
        };
        utterance.onerror = () => {
          if (completedRef.current || sessionRef.current !== session) return;
          runTimer(session, totalMs, progressRef.current);
        };

        synth.speak(utterance);
      };

      if (synth.speaking || synth.pending) synth.cancel();
      speakChunk();
    },
    [clearPlaybackTimers, finish, reportProgress, runTimer],
  );

  const runAudio = useCallback(
    (session: number, text: string, audioUrl: string, totalMs: number) => {
      const audio = getStoryAudio();
      if (!audio) {
        runSpeech(session, text, totalMs);
        return;
      }
      let fellBack = false;

      const fallBackToSpeech = () => {
        if (fellBack || completedRef.current || sessionRef.current !== session) return;
        fellBack = true;
        audio.ontimeupdate = null;
        runSpeech(session, text, totalMs);
      };

      setSource("audio");
      audio.muted = mutedRef.current;
      audio.ontimeupdate = () => {
        if (sessionRef.current !== session) return;
        const duration =
          Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : totalMs / 1000;
        const next = Math.min(1, audio.currentTime / duration);
        reportProgress(next);
        setWordIndex(wordIndexForProgress(wordsRef.current, next));
      };
      audio.onended = () => {
        if (sessionRef.current !== session) return;
        audio.ontimeupdate = null;
        audio.onended = null;
        finish();
      };
      audio.onerror = fallBackToSpeech;
      audio.src = audioUrl;

      const attempt = audio.play();
      if (attempt && typeof attempt.catch === "function") {
        attempt.catch(fallBackToSpeech);
      }
    },
    [finish, reportProgress, runSpeech],
  );

  const start = useCallback(
    (text: string, audioUrl?: string, options: StartOptions = {}) => {
      stopInternal(true);
      setSpeechUnavailable(false);

      const session = sessionRef.current;
      completedRef.current = false;
      const words = storyWords(text);
      wordsRef.current = words;
      setWordIndex(words.length > 0 ? 0 : null);

      const totalMs = estimateNarrationMs(text);
      const begin = () => {
        if (sessionRef.current !== session) return;
        if (mutedRef.current) {
          runTimer(session, totalMs);
          return;
        }
        if (audioUrl) {
          runAudio(session, text, audioUrl, totalMs);
          return;
        }
        runSpeech(session, text, totalMs);
      };

      if (options.immediate) {
        begin();
        return;
      }
      startTimerRef.current = window.setTimeout(() => {
        startTimerRef.current = null;
        begin();
      }, STORY_NARRATION_DELAY_MS);
    },
    [runAudio, runSpeech, runTimer, stopInternal],
  );

  const stop = useCallback(() => {
    stopInternal(true);
  }, [stopInternal]);

  const setMuted = useCallback((next: boolean) => {
    mutedRef.current = next;
    if (sharedAudio) sharedAudio.muted = next;
  }, []);

  useEffect(() => () => stopInternal(false), [stopInternal]);

  return { progress, wordIndex, source, speechUnavailable, start, stop, setMuted };
}
