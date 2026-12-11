"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { READ_ALONG_SENTENCES, type ReadAlongLevel } from "@/constants/sentences";
import { getInstalledVoices } from "@/lib/speech/engine";
import { isSpeechEnabled } from "@/lib/speech/preferences";
import { pickVoice } from "@/lib/speech/voices";

const LEVELS = [...new Set(READ_ALONG_SENTENCES.map((sentence) => sentence.level))];

export function KaraokeReader() {
  const [selectedLevel, setSelectedLevel] = useState<ReadAlongLevel>(LEVELS[0]!);
  const filtered = useMemo(
    () => READ_ALONG_SENTENCES.filter((sentence) => sentence.level === selectedLevel),
    [selectedLevel],
  );
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [slowMode, setSlowMode] = useState(true);
  const [readerMessage, setReaderMessage] = useState("");

  const readSessionRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);
  const singleWordTimerRef = useRef<number | null>(null);

  const current = filtered[sentenceIndex] ?? filtered[0]!;
  const words = useMemo(() => current.text.split(/\s+/), [current.text]);

  const stopReading = useCallback(() => {
    readSessionRef.current += 1;
    if (fallbackTimerRef.current !== null) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (singleWordTimerRef.current !== null) {
      clearTimeout(singleWordTimerRef.current);
      singleWordTimerRef.current = null;
    }
    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending)
    ) {
      window.speechSynthesis.cancel();
    }
    setIsReading(false);
    setActiveWordIndex(null);
  }, []);

  useEffect(
    () => () => {
      readSessionRef.current += 1;
      if (fallbackTimerRef.current !== null) clearInterval(fallbackTimerRef.current);
      if (singleWordTimerRef.current !== null) clearTimeout(singleWordTimerRef.current);
      if (
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        (window.speechSynthesis.speaking || window.speechSynthesis.pending)
      ) {
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  function finishReading(sessionId: number) {
    if (readSessionRef.current !== sessionId) return;
    readSessionRef.current += 1;
    if (fallbackTimerRef.current !== null) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setIsReading(false);
    setActiveWordIndex(null);
  }

  function startKaraokeRead() {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setReaderMessage("Read-aloud audio is not available in this browser.");
      return;
    }

    stopReading();
    setReaderMessage("");
    if (!isSpeechEnabled()) {
      setReaderMessage("Read-aloud is turned off. Tap the Voice button at the top to turn it back on.");
      return;
    }
    const voice = pickVoice("en-GB", getInstalledVoices());
    if (!voice) {
      setReaderMessage("No offline English voice is installed. Install a device voice to read aloud.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(current.text);
    const sessionId = readSessionRef.current;
    const wordInterval = slowMode ? 620 : 440;
    let boundarySeen = false;
    let lastBoundaryAt = Date.now();
    let fallbackIndex = 0;

    utterance.lang = voice.lang;
    utterance.voice = voice as SpeechSynthesisVoice;
    utterance.rate = slowMode ? 0.72 : 0.92;
    setIsReading(true);
    setActiveWordIndex(0);

    utterance.onboundary = (event) => {
      if (readSessionRef.current !== sessionId || event.name !== "word") return;
      boundarySeen = true;
      lastBoundaryAt = Date.now();
      const spokenBefore = current.text.slice(0, event.charIndex).trim();
      const boundaryIndex = spokenBefore ? spokenBefore.split(/\s+/).length : 0;
      fallbackIndex = Math.max(fallbackIndex, Math.min(boundaryIndex, words.length - 1));
      setActiveWordIndex(fallbackIndex);
    };

    fallbackTimerRef.current = window.setInterval(() => {
      if (readSessionRef.current !== sessionId) return;
      if (boundarySeen && Date.now() - lastBoundaryAt < 1300) return;
      fallbackIndex = Math.min(fallbackIndex + 1, words.length - 1);
      setActiveWordIndex(fallbackIndex);
    }, wordInterval);

    utterance.onend = () => finishReading(sessionId);
    utterance.onerror = () => {
      if (readSessionRef.current !== sessionId) return;
      setReaderMessage("The sentence audio could not be played. Please try again.");
      finishReading(sessionId);
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setReaderMessage("The sentence audio could not be played. Please try again.");
      finishReading(sessionId);
    }
  }

  function speakSingleWord(rawWord: string, index: number) {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setReaderMessage("Word audio is not available in this browser.");
      return;
    }

    stopReading();
    setReaderMessage("");
    setActiveWordIndex(index);
    if (!isSpeechEnabled()) {
      setActiveWordIndex(null);
      setReaderMessage("Read-aloud is turned off. Tap the Voice button at the top to turn it back on.");
      return;
    }
    if (!speakText(rawWord.replace(/[.,!?]/g, ""))) {
      setActiveWordIndex(null);
      setReaderMessage("No offline English voice is installed. Install a device voice to read aloud.");
      return;
    }
    singleWordTimerRef.current = window.setTimeout(() => {
      setActiveWordIndex(null);
      singleWordTimerRef.current = null;
    }, 850);
  }

  function changeLevel(level: ReadAlongLevel) {
    stopReading();
    setReaderMessage("");
    setSelectedLevel(level);
    setSentenceIndex(0);
  }

  function goPrev() {
    stopReading();
    setReaderMessage("");
    setSentenceIndex((previous) => (previous - 1 + filtered.length) % filtered.length);
  }

  function goNext() {
    stopReading();
    setReaderMessage("");
    setSentenceIndex((previous) => (previous + 1) % filtered.length);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Reading levels">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => changeLevel(level)}
            aria-pressed={selectedLevel === level}
            className={`rounded-full px-4 py-1.5 text-xs font-bold shadow transition ${
              selectedLevel === level
                ? "bg-primary text-primary-foreground"
                : "border border-card-border bg-card text-foreground/75 hover:bg-foreground/5"
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-card-border bg-card p-4 text-center shadow-md sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-foreground/55">
          <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">
            Focus: {current.focusSound}
          </span>
          <span>
            Sentence {sentenceIndex + 1} of {filtered.length}
          </span>
        </div>

        <div className="mb-3 text-5xl" aria-hidden="true">
          {current.emoji}
        </div>

        <div
          className="my-6 flex flex-wrap items-center justify-center gap-2 text-2xl font-bold leading-relaxed sm:text-3xl"
          role="group"
          aria-label="Tap a word to hear it"
        >
          {words.map((word, index) => {
            const isHighlighted = activeWordIndex === index;
            return (
              <button
                key={`${current.id}-${index}`}
                type="button"
                onClick={() => speakSingleWord(word, index)}
                aria-current={isHighlighted ? "true" : undefined}
                title="Tap to hear this word"
                className={`rounded-xl px-2.5 py-1 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isHighlighted
                    ? "scale-110 bg-primary text-primary-foreground shadow-md"
                    : "text-foreground hover:bg-primary/10 hover:text-primary"
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>

        <p className="mb-5 text-xs text-foreground/50">
          Press <strong>Read Along</strong> to follow the highlighted words, or tap a word to hear it.
        </p>

        {readerMessage && (
          <p className="mb-3 text-sm text-foreground/70" role="status">
            {readerMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {isReading ? (
            <button
              type="button"
              onClick={stopReading}
              className="rounded-xl bg-red-600 px-6 py-3 text-base font-bold text-white shadow hover:bg-red-500"
            >
              ⏹ Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={startKaraokeRead}
              className="rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow hover:opacity-90"
            >
              🔊 Read Along
            </button>
          )}

          <button
            type="button"
            onClick={() => setSlowMode((previous) => !previous)}
            aria-pressed={slowMode}
            className="rounded-xl border border-card-border bg-background px-4 py-3 text-sm font-semibold text-foreground shadow-sm hover:bg-foreground/5"
          >
            {slowMode ? "🐢 Slow Voice (On)" : "🐇 Normal Speed"}
          </button>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-card-border pt-4">
          <button
            type="button"
            onClick={goPrev}
            className="rounded-lg border border-card-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-foreground/5"
          >
            ← Previous
          </button>
          <button
            type="button"
            onClick={goNext}
            className="rounded-lg border border-card-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-foreground/5"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
