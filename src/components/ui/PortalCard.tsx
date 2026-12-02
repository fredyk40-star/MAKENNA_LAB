"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { playChildFeedback } from "@/lib/child-feedback";
import { cn } from "@/lib/utils";

export interface PortalCardProps {
  children: ReactNode;
  href?: string;
  className?: string;
  variant?: "default" | "elevated" | "outlined" | "ghost";
  padding?: "none" | "sm" | "md" | "lg";
  onClick?: () => void;
  ariaLabel?: string;
  ariaPressed?: boolean;
  soundOnTap?: boolean;
}

const paddingClasses = {
  none: "",
  sm: "p-3",
  md: "p-5",
  lg: "p-6",
};

const variantClasses = {
  default: "bg-card border border-card-border shadow-sm",
  elevated: "bg-card border border-card-border shadow-xl shadow-black/15",
  outlined: "bg-transparent border-2 border-primary/30",
  ghost: "bg-transparent border border-transparent hover:bg-primary/5",
};

const baseClasses =
  "group flex flex-col rounded-2xl transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/15 active:scale-[0.99] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function PortalCard({
  children,
  href,
  className,
  variant = "default",
  padding = "md",
  onClick,
  ariaLabel,
  ariaPressed,
  soundOnTap = true,
}: PortalCardProps) {
  const classes = cn(baseClasses, variantClasses[variant], paddingClasses[padding], className);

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
