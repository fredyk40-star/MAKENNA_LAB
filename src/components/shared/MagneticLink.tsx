"use client";

import { useMotionValue, useReducedMotion, useSpring, motion } from "motion/react";
import type { MouseEvent, ReactNode, PointerEvent } from "react";

export function MagneticLink({
  href,
  children,
  className,
  onClick,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const reducedMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 280, damping: 20, mass: 0.35 });
  const y = useSpring(pointerY, { stiffness: 280, damping: 20, mass: 0.35 });

  function moveWithPointer(event: PointerEvent<HTMLAnchorElement>) {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - bounds.left - bounds.width / 2) * 0.16);
    pointerY.set((event.clientY - bounds.top - bounds.height / 2) * 0.16);
  }

  function resetPosition() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <motion.a
      href={href}
      className={`ripple-button inline-flex items-center justify-center gap-2 ${className ?? ""}`}
      style={{ x, y }}
      onClick={onClick}
      onPointerMove={moveWithPointer}
      onPointerLeave={resetPosition}
    >
      {children}
    </motion.a>
  );
}
