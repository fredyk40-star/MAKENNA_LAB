import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Canonical MAKENNA LAB mark. The emblem is a wide transparent image, so it is
 * rendered without a border or plate and sits cleanly beside the wordmark. The
 * wordmark is real text, which stays legible on every screen.
 */
export function BrandLogo({
  size = 44,
  showWordmark = true,
  priority = false,
  className,
}: {
  size?: number;
  showWordmark?: boolean;
  priority?: boolean;
  className?: string;
}) {
  // The emblem is a 3:2 image, so size its box to that ratio instead of
  // crushing it into a square. This keeps the artwork sharp and legible.
  const height = size;
  const width = Math.round(size * 1.5);
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className="relative flex shrink-0 items-center justify-center"
        style={{ width, height }}
      >
        <Image
          src="/logo/Makenna Lab Learning Emblem-1.png"
          alt={showWordmark ? "" : "MAKENNA LAB"}
          width={width}
          height={height}
          priority={priority}
          quality={100}
          className="size-full object-contain"
        />
      </span>
      {showWordmark ? (
        <span className="truncate text-lg font-bold tracking-tight text-foreground">
          MAKENNA<span className="text-emerald-300">LAB</span>
        </span>
      ) : null}
    </span>
  );
}
