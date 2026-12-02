"use client";

import { useEffect, useRef, type RefObject } from "react";

type GestureDetails = {
  target: EventTarget | null;
};

type GestureHandlers = {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  onLongPress?: (details: GestureDetails) => void;
  onDoubleTap?: () => void;
};

type GestureOptions = {
  threshold?: number;
  longPressDelay?: number;
  doubleTapDelay?: number;
};

type TouchStart = {
  x: number;
  y: number;
  time: number;
  target: EventTarget | null;
  longPressTriggered: boolean;
};

export function useGestures<T extends HTMLElement>(
  elementRef: RefObject<T | null>,
  handlers: GestureHandlers,
  { threshold = 50, longPressDelay = 600, doubleTapDelay = 300 }: GestureOptions = {},
) {
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    let touchStart: TouchStart | null = null;
    let previousTap: { x: number; y: number; time: number } | null = null;
    let longPressTimer: number | undefined;
    let clickSuppressionTarget: Node | null = null;
    let clickSuppressionTimer: number | undefined;

    function clearLongPress() {
      if (longPressTimer !== undefined) {
        window.clearTimeout(longPressTimer);
        longPressTimer = undefined;
      }
    }

    function clearClickSuppression() {
      if (clickSuppressionTimer !== undefined) {
        window.clearTimeout(clickSuppressionTimer);
        clickSuppressionTimer = undefined;
      }
      clickSuppressionTarget = null;
    }

    function handleTouchStart(event: TouchEvent) {
      if (event.touches.length !== 1) {
        clearLongPress();
        touchStart = null;
        return;
      }

      const touch = event.touches[0];
      if (!touch) return;

      touchStart = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
        target: event.target,
        longPressTriggered: false,
      };

      clearLongPress();
      longPressTimer = window.setTimeout(() => {
        if (!touchStart) return;
        touchStart.longPressTriggered = true;
        if (touchStart.target instanceof Node) {
          clickSuppressionTarget = touchStart.target;
          clickSuppressionTimer = window.setTimeout(clearClickSuppression, 800);
        }
        handlersRef.current.onLongPress?.({ target: touchStart.target });
      }, longPressDelay);
    }

    function handleTouchMove(event: TouchEvent) {
      const touch = event.touches[0];
      if (!touchStart || !touch) return;
      if (Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) > 10) {
        clearLongPress();
      }
    }

    function handleTouchEnd(event: TouchEvent) {
      clearLongPress();
      const start = touchStart;
      touchStart = null;
      const touch = event.changedTouches[0];
      if (!start || !touch || start.longPressTriggered) return;

      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;
      const distance = Math.hypot(deltaX, deltaY);
      const elapsed = Date.now() - start.time;

      if (distance > threshold && elapsed < 600) {
        previousTap = null;
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
          if (deltaX > 0) handlersRef.current.onSwipeRight?.();
          else handlersRef.current.onSwipeLeft?.();
        } else if (deltaY > 0) {
          handlersRef.current.onSwipeDown?.();
        } else {
          handlersRef.current.onSwipeUp?.();
        }
        return;
      }

      if (distance >= 20 || elapsed >= doubleTapDelay || !handlersRef.current.onDoubleTap) return;

      if (
        previousTap &&
        Date.now() - previousTap.time < doubleTapDelay &&
        Math.hypot(touch.clientX - previousTap.x, touch.clientY - previousTap.y) < 20
      ) {
        previousTap = null;
        handlersRef.current.onDoubleTap();
      } else {
        previousTap = { x: touch.clientX, y: touch.clientY, time: Date.now() };
      }
    }

    function handleTouchCancel() {
      clearLongPress();
      touchStart = null;
      previousTap = null;
    }

    function handleClickCapture(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node) || !clickSuppressionTarget) return;
      if (
        target === clickSuppressionTarget ||
        target.contains(clickSuppressionTarget) ||
        clickSuppressionTarget.contains(target)
      ) {
        event.preventDefault();
        event.stopPropagation();
        clearClickSuppression();
      }
    }

    element.addEventListener("touchstart", handleTouchStart, { passive: true });
    element.addEventListener("touchmove", handleTouchMove, { passive: true });
    element.addEventListener("touchend", handleTouchEnd, { passive: true });
    element.addEventListener("touchcancel", handleTouchCancel, { passive: true });
    element.addEventListener("click", handleClickCapture, true);

    return () => {
      clearLongPress();
      clearClickSuppression();
      element.removeEventListener("touchstart", handleTouchStart);
      element.removeEventListener("touchmove", handleTouchMove);
      element.removeEventListener("touchend", handleTouchEnd);
      element.removeEventListener("touchcancel", handleTouchCancel);
      element.removeEventListener("click", handleClickCapture, true);
    };
  }, [doubleTapDelay, elementRef, longPressDelay, threshold]);
}
