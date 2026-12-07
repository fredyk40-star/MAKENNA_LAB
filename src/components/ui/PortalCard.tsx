"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { playChildFeedback } from "@/lib/child-feedback";
import { cn } from "@/lib/utils";
import { portalCardVariants, type PortalCardVariantProps } from "@/components/ui/variants";

export interface PortalCardProps extends PortalCardVariantProps {
  children: ReactNode;
  href?: string;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
  ariaPressed?: boolean;
  soundOnTap?: boolean;
}

export function PortalCard({
  children,
  href,
  className,
  variant = "default",
  padding = "md",
  interactive,
  onClick,
  ariaLabel,
  ariaPressed,
  soundOnTap = true,
}: PortalCardProps) {
  const isInteractive = interactive ?? Boolean(href || onClick);
  const classes = cn(portalCardVariants({ variant, padding, interactive: isInteractive }), className);

  function handleInteraction() {
    if (soundOnTap) playChildFeedback("tap");
    onClick?.();
  }

  if (href) {
    return (
      <Link href={href} onClick={handleInteraction} aria-label={ariaLabel} className={classes}>
        {children}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={handleInteraction}
        aria-label={ariaLabel}
        aria-pressed={ariaPressed}
        className={cn("text-left", classes)}
      >
        {children}
      </button>
    );
  }

  return <div className={classes}>{children}</div>;
}
