import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

/** Reusable glass card used across the parent portal. */
export function ParentCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  tone = "default",
  href,
}: {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  tone?: "default" | "emerald" | "violet" | "rose";
  /** When set, the whole card becomes a link that opens the full page. */
  href?: string;
}) {
  const tones = {
    default: "border-foreground/12 bg-foreground/5",
    emerald: "border-emerald-400/20 bg-emerald-400/5",
    violet: "border-emerald-400/20 bg-emerald-400/5",
    rose: "border-rose-400/20 bg-rose-400/5",
  };

  const content = (
    <section className={`overflow-hidden rounded-2xl border p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6 ${tones[tone]}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {Icon && (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-foreground/5 text-emerald-600">
                <Icon className="size-5" aria-hidden />
              </span>
            )}
            <div>
              {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
              {description && <p className="mt-1 text-sm text-foreground/55">{description}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );

  if (href) {
    return (
      <Link href={href} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
        {content}
      </Link>
    );
  }

  return content;
}
