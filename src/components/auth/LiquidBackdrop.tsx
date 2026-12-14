"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * The morphing "liquid" backdrop for the sign-in surface.
 *
 * Each blob animates only compositor-friendly properties (transform) plus its
 * border-radius. The blur is static: re-filtering a large blurred layer on every
 * frame is the expensive part on mid-range phones, so it must never animate.
 *
 * Shapes are fixed values rather than random ones so server and client render
 * the same markup and hydration stays clean. `initial` is explicit (not
 * `initial={false}`) for the same reason: the server and the hydrating client
 * must agree on the first frame.
 */

type BlobConfig = {
  className: string;
  backgroundImage: string;
  duration: number;
  delay?: number;
  x: number[];
  y: number[];
  scale: number[];
  rotate: number[];
  borderRadius: string[];
};

const SHAPE_A = "58% 42% 63% 37%";
const SHAPE_B = "42% 58% 37% 63%";
const SHAPE_C = "63% 37% 52% 48%";

const BLOBS: BlobConfig[] = [
  {
    className: "-left-28 -top-36 h-[24rem] w-[24rem] sm:h-[34rem] sm:w-[34rem]",
    backgroundImage:
      "radial-gradient(circle at 32% 34%, rgba(152, 64, 99, 0.72), rgba(152, 64, 99, 0) 70%)",
    duration: 22,
    x: [0, 92, -36, 0],
    y: [0, 58, 118, 0],
    scale: [1, 1.12, 0.94, 1],
    rotate: [0, 14, -9, 0],
    borderRadius: [SHAPE_A, SHAPE_B, SHAPE_C, SHAPE_A],
  },
  {
    className: "-right-24 top-10 h-[20rem] w-[20rem] sm:h-[30rem] sm:w-[30rem]",
    backgroundImage:
      "radial-gradient(circle at 40% 40%, rgba(246, 70, 104, 0.42), rgba(246, 70, 104, 0) 72%)",
    duration: 26,
    delay: 1.4,
    x: [0, -74, 28, 0],
    y: [0, 86, 34, 0],
    scale: [1, 0.92, 1.14, 1],
    rotate: [0, -12, 8, 0],
    borderRadius: [SHAPE_B, SHAPE_C, SHAPE_A, SHAPE_B],
  },
  {
    className: "-bottom-40 left-1/2 h-[26rem] w-[30rem] -translate-x-1/2 sm:h-[32rem] sm:w-[42rem]",
    backgroundImage:
      "radial-gradient(circle at 50% 50%, rgba(65, 67, 106, 0.85), rgba(65, 67, 106, 0) 74%)",
    duration: 30,
    delay: 0.6,
    x: [0, 60, -60, 0],
    y: [0, -48, -20, 0],
    scale: [1, 1.08, 1.02, 1],
    rotate: [0, 6, -6, 0],
    borderRadius: [SHAPE_C, SHAPE_A, SHAPE_B, SHAPE_C],
  },
  {
    className: "left-[18%] top-1/3 h-56 w-56 sm:h-72 sm:w-72",
    backgroundImage:
      "radial-gradient(circle at 50% 50%, rgba(124, 58, 237, 0.3), rgba(124, 58, 237, 0) 72%)",
    duration: 18,
    delay: 2.2,
    x: [0, 46, -32, 0],
    y: [0, -54, 24, 0],
    scale: [1, 1.16, 0.9, 1],
    rotate: [0, 10, -14, 0],
    borderRadius: [SHAPE_A, SHAPE_C, SHAPE_B, SHAPE_A],
  },
];

export function LiquidBackdrop() {
  const reducedMotion = useReducedMotion();

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {BLOBS.map((blob, index) => (
        <motion.div
          key={index}
          className={`absolute ${blob.className}`}
          style={{
            backgroundImage: blob.backgroundImage,
            filter: "blur(64px)",
            willChange: "transform",
          }}
          initial={{
            x: 0,
            y: 0,
            scale: 1,
            rotate: 0,
            borderRadius: blob.borderRadius[0],
          }}
          animate={{
            x: blob.x,
            y: blob.y,
            scale: blob.scale,
            rotate: blob.rotate,
            borderRadius: blob.borderRadius,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  duration: blob.duration,
                  delay: blob.delay ?? 0,
                  repeat: Infinity,
                  repeatType: "mirror",
                  ease: "easeInOut",
                }
          }
        />
      ))}

      {/* Peach bloom at the top and a deep vignette at the bottom add depth
          without another blurred layer. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_-15%,rgba(254,150,119,0.16),transparent_58%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,10,30,0.22)_0%,transparent_32%,rgba(11,10,30,0.58)_100%)]" />
    </div>
  );
}
