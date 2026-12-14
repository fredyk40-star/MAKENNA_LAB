import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Reusable glass card for student-portal content. */
export function StudentCard({
  id,
  title,
  description,
  icon: Icon,
  action,
  children,
  tone = "default",
}: {
  id?: string;
  title?: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  tone?: "default" | "emerald" | "violet" | "amber" | "rose" | "sky";
}) {
  const tones = {
    default: "border-foreground/12 bg-foreground/5",
    emerald: "border-emerald-400/20 bg-emerald-400/5",
    violet: "border-violet-400/20 bg-violet-400/5",
    amber: "border-amber-400/20 bg-amber-400/5",
    rose: "border-rose-400/20 bg-rose-400/5",
    sky: "border-sky-400/20 bg-sky-400/5",
  };

  return (
    <section id={id} className={`overflow-hidden rounded-2xl border p-4 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6 ${tones[tone]}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-col gap-2.5 sm:mb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-foreground/5 text-emerald-600 sm:size-10">
                <Icon className="size-4 sm:size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-base font-semibold text-foreground sm:text-lg">{title}</h2>}
              {description && <p className="mt-1 text-xs leading-5 text-foreground/55 sm:text-sm">{description}</p>}
            </div>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-foreground/15 p-4 sm:flex-row sm:items-center sm:p-6">
      {Icon && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-foreground/5 text-foreground/40 sm:size-12">
          <Icon className="size-5 sm:size-6" aria-hidden />
        </span>
      )}
      <p className="text-sm leading-relaxed text-foreground/55">{children}</p>
    </div>
  );
}
