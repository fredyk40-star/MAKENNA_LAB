"use client";

import { useCallback, useEffect, useRef } from "react";

import { speakText } from "@/components/child/SpeakButton";

type AutoSpeakOptions = {
  enabled?: boolean;
  delay?: number;
  once?: boolean;
  interruptible?: boolean;
};

export function useAutoSpeak(
  text: string,
  { enabled = true, delay = 500, once = true, interruptible = true }: AutoSpeakOptions = {},
) {
  const spokenRef = useRef(false);
  const trigger = useCallback(() => {
    if (!enabled || !text.trim()) return;
    if (!interruptible && window.speechSynthesis?.speaking) return;
    speakText(text);
    spokenRef.current = true;
  }, [enabled, interruptible, text]);

  useEffect(() => {
    if (!enabled || !text.trim() || (once && spokenRef.current)) return;

    const timer = window.setTimeout(() => {
      if (once && spokenRef.current) return;
      trigger();
    }, delay);

    return () => window.clearTimeout(timer);
  }, [delay, enabled, once, text, trigger]);

  return { trigger };
}
