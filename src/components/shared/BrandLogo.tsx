import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Canonical MAKENNA LAB mark. The emblem is a wide transparent image, so it is
 * rendered inside a bounded plate with padding instead of being crushed into a
 * tiny square. The wordmark is real text, which stays legible on every screen.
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
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-foreground/15"
        style={{ width: size, height: size }}
      >
        <Image
          src="/logo/Makenna Lab Learning Emblem-1.png"
          alt={showWordmark ? "" : "MAKENNA LAB"}
          width={size}
          height={size}
          priority={priority}
          className="size-full object-contain p-1"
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
