import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const toneClasses: Record<string, string> = {
  default: "border-foreground/10 bg-foreground/5",
  emerald: "border-emerald-400/25 bg-emerald-400/8",
  violet: "border-emerald-400/25 bg-emerald-400/8",
  amber: "border-amber-400/25 bg-amber-400/8",
  rose: "border-rose-400/25 bg-rose-400/8",
};

export function DeveloperCard({
  title,
  description,
  icon: Icon,
  tone = "default",
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  tone?: keyof typeof toneClasses;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-3xl border p-4 backdrop-blur-xl sm:p-5", toneClasses[tone], className)}>
      {(title || action) && (
        <header className="mb-3 flex flex-wrap items-start justify-between gap-3 sm:mb-4">
          <div className="flex items-start gap-3">
            {Icon && (
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-foreground/15 bg-foreground/5 text-emerald-600 sm:size-9">
                <Icon className="size-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-sm font-semibold text-foreground sm:text-base">{title}</h2>}
              {description && <p className="mt-1 text-xs text-foreground/55 sm:text-sm">{description}</p>}
            </div>
          </div>
          {action ? <div className="min-w-0 max-w-full">{action}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}

export function DeveloperEmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-foreground/15 bg-card p-5 text-center sm:p-8">
      <p className="text-sm font-medium text-foreground/80">{title}</p>
      <p className="mt-2 text-xs text-foreground/50 sm:text-sm">{description}</p>
    </div>
  );
}
