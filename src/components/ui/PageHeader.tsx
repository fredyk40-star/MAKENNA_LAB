"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  backLabel = "Back to portal",
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("animate-fade-in-down mb-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {badge}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-foreground/65">{subtitle}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-card-border bg-card px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/10"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
