"use client";

import { useCallback, useEffect, useRef } from "react";

import { animationClasses } from "@/lib/animations";

/**
 * Reduced-motion turns the animation off entirely, so `animationend` never
 * fires. This fallback still clears the class shortly after the 400ms shake.
 */
const SHAKE_CLEANUP_MS = 450;

/**
 * Replays the shared 400ms `shake` keyframes on an element in place.
 *
 * The class is removed, layout is flushed and the class is re-added, so two
 * identical failures in a row both animate. Only `transform` moves, so the
 * surrounding page layout never shifts.
 */
export function useShake<T extends HTMLElement>() {
  const shakeRef = useRef<T | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const shake = useCallback(() => {
    const element = shakeRef.current;
    if (!element) return;

    cleanupRef.current?.();

    element.classList.remove(animationClasses.shake);
    // Reading layout forces the browser to commit the removed class, which is
    // what lets the same keyframes restart on a repeated failure.
    void element.offsetWidth;
    element.classList.add(animationClasses.shake);

    const stop = () => {
      element.classList.remove(animationClasses.shake);
      element.removeEventListener("animationend", stop);
      window.clearTimeout(timer);
      cleanupRef.current = null;
    };
    const timer = window.setTimeout(stop, SHAKE_CLEANUP_MS);

    cleanupRef.current = stop;
    element.addEventListener("animationend", stop);
  }, []);

  useEffect(() => {
    return () => cleanupRef.current?.();
  }, []);

  return { shake, shakeRef };
}
