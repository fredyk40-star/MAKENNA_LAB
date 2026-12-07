/**
 * Shared animation tokens (Phase 4).
 * Names map to keyframes/utilities defined in `src/app/globals.css`.
 * Use for inline style `animation` values or compose with className utilities.
 */

export const animations = {
  // Entrance
  fadeIn: "fade-in 250ms ease-out both",
  fadeInUp: "fade-in-up 450ms cubic-bezier(0.16, 1, 0.3, 1) both",
  fadeInDown: "fade-in-down 380ms cubic-bezier(0.16, 1, 0.3, 1) both",
  slideUp: "slide-up 280ms cubic-bezier(0.16, 1, 0.3, 1) both",
  slideDown: "slide-down 280ms cubic-bezier(0.16, 1, 0.3, 1) both",
  scaleIn: "scale-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both",

  // Stagger helper
  staggerIn: (delayMs: number) =>
    `stagger-in 420ms cubic-bezier(0.16, 1, 0.3, 1) ${Math.max(0, delayMs)}ms both`,

  // Feedback / ambient
  pulseRing: "pulse-ring 2s ease-in-out infinite",
  bounceGentle: "bounce-gentle 2.2s ease-in-out infinite",
  wiggle: "wiggle 1s ease-in-out infinite",
  shake: "shake 400ms cubic-bezier(0.16, 1, 0.3, 1) both",

  // Loading
  shimmer: "shimmer 1.5s infinite",
  spin: "spin 1s linear infinite",
} as const;

export type AnimationName = keyof typeof animations;

/** Utility class names matching globals.css animation helpers. */
export const animationClasses = {
  fadeIn: "animate-fade-in",
  fadeInUp: "animate-fade-in-up",
  fadeInDown: "animate-fade-in-down",
  slideUp: "animate-slide-up",
  slideDown: "animate-slide-down",
  scaleIn: "animate-scale-in",
  staggerIn: "animate-stagger-in",
  pulseRing: "animate-pulse-ring",
  bounceGentle: "animate-bounce-gentle",
  wiggle: "animate-wiggle",
  shake: "animate-shake",
  spin: "animate-spin",
} as const;
