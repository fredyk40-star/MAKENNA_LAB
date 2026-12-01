"use client";

import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

interface SkeletonProps {
  variant?: "text" | "circular" | "rectangular" | "card";
  width?: string | number;
  height?: string | number;
  className?: string;
  lines?: number;
}

export function Skeleton({
  variant = "text",
  width,
  height,
  className,
  lines = 1,
}: SkeletonProps) {
  const baseStyle: CSSProperties = {
    background:
      "linear-gradient(90deg, var(--card-border) 25%, rgba(255,255,255,0.12) 50%, var(--card-border) 75%)",
    backgroundSize: "200% 100%",
    animation: "shimmer 1.5s infinite",
    borderRadius: variant === "circular" ? "9999px" : variant === "text" ? "4px" : "0.75rem",
  };

  if (variant === "text") {
    return (
      <div className={cn("space-y-2", className)} role="status" aria-label="Loading">
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            style={{
              ...baseStyle,
              width:
                typeof width === "number"
                  ? `${width}px`
                  : width ?? (lines > 1 && i === lines - 1 ? "60%" : "100%"),
              height: height || "1rem",
            }}
          />
        ))}
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div
        className={cn("overflow-hidden rounded-2xl border border-card-border bg-card", className)}
        style={{ width, height: height || "200px" }}
        role="status"
        aria-label="Loading card"
      >
        <div style={{ ...baseStyle, width: "100%", height: "60%", borderRadius: 0 }} />
        <div className="space-y-3 p-4">
          <div style={{ ...baseStyle, width: "80%", height: "1.5rem" }} />
          <div style={{ ...baseStyle, width: "50%", height: "1rem" }} />
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        ...baseStyle,
        width: typeof width === "number" ? `${width}px` : width || "100%",
        height: height || "1rem",
      }}
      className={cn(className)}
      role="status"
      aria-label="Loading"
    />
  );
}
