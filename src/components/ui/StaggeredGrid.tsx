"use client";

import { Children, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/utils";

interface StaggeredGridProps {
  children: ReactNode;
  columns?: 1 | 2 | 3 | 4;
  gap?: "sm" | "md" | "lg";
  className?: string;
  delayBase?: number;
  delayStep?: number;
}

const columnClasses = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};

const gapClasses = {
  sm: "gap-3",
  md: "gap-4",
  lg: "gap-6",
};

export function StaggeredGrid({
  children,
  columns = 3,
  gap = "md",
  className,
  delayBase = 40,
  delayStep = 55,
}: StaggeredGridProps) {
  const items = Children.toArray(children);

  return (
    <div className={cn("grid", columnClasses[columns], gapClasses[gap], className)} role="list">
      {items.map((child, index) => (
        <div
          key={index}
          className="animate-stagger-in"
          style={
            {
              animationDelay: `${delayBase + Math.min(index, 8) * delayStep}ms`,
            } as CSSProperties
          }
          role="listitem"
        >
          {child}
        </div>
      ))}
    </div>
  );
}
