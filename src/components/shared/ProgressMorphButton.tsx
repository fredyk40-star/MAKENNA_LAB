"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type ProgressMorphButtonProps = {
  label: string;
  busyLabel?: string;
  completeLabel?: string;
  progress?: number;
  busy?: boolean;
  indeterminate?: boolean;
  completed?: boolean;
  autoComplete?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function ProgressMorphButton({
  label,
  busyLabel = "Preparing download…",
  completeLabel = "Download ready",
  progress = 0,
  busy = false,
  indeterminate = false,
  completed = false,
  autoComplete = false,
  disabled = false,
  icon,
  className = "",
  onClick,
}: ProgressMorphButtonProps) {
  const reducedMotion = useReducedMotion();
  const [instantComplete, setInstantComplete] = useState(false);
  const progressValue = Math.min(100, Math.max(0, progress));
  const isComplete = completed || instantComplete;
  const showProgress = busy || instantComplete;
  const visualProgress = busy ? progressValue : instantComplete ? 100 : 0;
  const hasIndeterminateProgress = busy && indeterminate;
  const isIndeterminate = hasIndeterminateProgress && !reducedMotion;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    onClick(event);
    if (busy || !autoComplete) return;
    setInstantComplete(true);
    window.setTimeout(() => setInstantComplete(false), 1100);
  }

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      disabled={disabled || busy}
      aria-busy={busy}
      animate={{
        borderRadius: showProgress ? "1.1rem" : "999px",
        scale: instantComplete ? 1.02 : 1,
      }}
      transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: "easeOut" }}
      className={`relative isolate inline-flex min-h-10 items-center justify-center gap-2 overflow-hidden disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {showProgress && (
        <motion.span
          role="progressbar"
          aria-label={busy ? busyLabel : completeLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={hasIndeterminateProgress ? undefined : Math.round(visualProgress)}
          aria-valuetext={hasIndeterminateProgress ? "In progress" : undefined}
          className={`absolute inset-y-0 left-0 z-0 rounded-[inherit] bg-emerald-400/25 ${
            hasIndeterminateProgress ? "w-1/3" : "w-full"
          }`}
          initial={false}
          animate={
            isIndeterminate
              ? { x: ["-100%", "300%"] }
              : { scaleX: hasIndeterminateProgress ? 0.35 : visualProgress / 100 }
          }
          transition={
            isIndeterminate
              ? { duration: 0.95, repeat: Infinity, ease: "easeInOut" }
              : { duration: reducedMotion ? 0.01 : 0.3, ease: "easeOut" }
          }
          style={isIndeterminate ? undefined : { originX: 0 }}
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {icon}
        {busy
          ? hasIndeterminateProgress
            ? busyLabel
            : `${busyLabel} ${Math.round(progressValue)}%`
          : isComplete
            ? completeLabel
            : label}
      </span>
    </motion.button>
  );
}
