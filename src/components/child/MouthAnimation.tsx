"use client";

import { useId } from "react";

import type { MouthShape } from "@/constants/phonemes";

type Props = {
  mouthShape: MouthShape;
  phonemeLabel: string;
  isAnimating?: boolean;
  className?: string;
};

const MOUTH_PATHS: Record<MouthShape, string> = {
  closed: "M28 52 Q50 58 72 52 Q50 64 28 52",
  wide: "M24 45 Q50 36 76 45 Q72 65 50 68 Q28 65 24 45",
  open: "M28 43 Q50 32 72 43 Q75 72 50 77 Q25 72 28 43",
  rounded: "M35 43 C35 31 65 31 65 43 C65 57 59 64 50 64 C41 64 35 57 35 43",
  teeth: "M25 45 Q50 35 75 45 Q73 66 50 70 Q27 66 25 45",
  tongue: "M28 43 Q50 33 72 43 Q75 70 50 75 Q25 70 28 43",
};

export function MouthAnimation({
  mouthShape,
  phonemeLabel,
  isAnimating = true,
  className = "",
}: Props) {
  const gradientId = `mouth-gradient-${useId().replaceAll(":", "")}`;
  const showsTeeth = mouthShape === "teeth" || mouthShape === "tongue";

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`Mouth position for ${phonemeLabel}`}
        className={`h-24 w-24 ${isAnimating ? "animate-pulse" : ""}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#FDBA74" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill={`url(#${gradientId})`} />
        <ellipse cx="35" cy="39" rx="3" ry="4" fill="#334155" />
        <ellipse cx="65" cy="39" rx="3" ry="4" fill="#334155" />
        <path d={MOUTH_PATHS[mouthShape]} fill="#7F1D1D" stroke="#7F1D1D" strokeWidth="2" />
        {showsTeeth && (
          <path d="M34 44 Q50 39 66 44 L64 51 Q50 55 36 51Z" fill="#FFF" />
        )}
        {mouthShape === "tongue" && (
          <path d="M38 61 Q50 48 62 61 Q60 72 50 73 Q40 72 38 61Z" fill="#FB7185" />
        )}
      </svg>
      <span className="text-xs font-semibold text-foreground/70">{phonemeLabel}</span>
    </div>
  );
}
