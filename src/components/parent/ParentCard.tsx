import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

/**
 * Reusable glass card used across the parent portal.
 *
 * `collapsible` turns the card into a native `<details>` accordion on phones
 * (so long report pages stay short) while staying fully expanded from tablet
 * width up — no client JavaScript needed.
 */
export function ParentCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  tone = "default",
  href,
  collapsible = false,
  defaultOpen = false,
}: {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  tone?: "default" | "emerald" | "violet" | "rose";
  /** When set, the whole card becomes a link that opens the full page. */
  href?: string;
  /** On phones, hide the body until opened. Always expanded on md+ screens. */
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const tones = {
    default: "border-foreground/12 bg-foreground/5",
    emerald: "border-emerald-400/20 bg-emerald-400/5",
    violet: "border-emerald-400/20 bg-emerald-400/5",
    rose: "border-rose-400/20 bg-rose-400/5",
  };

  const shell = `overflow-hidden rounded-2xl border shadow-xl shadow-black/20 backdrop-blur-xl ${tones[tone]}`;

  const header = (asSummary: boolean) => {
    const Tag = asSummary ? "summary" : "header";
    return (
      <Tag
        className={`flex flex-wrap items-start justify-between gap-3 sm:gap-4 ${
          asSummary ? "cursor-pointer select-none" : ""
        }`}
      >
        <span className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-foreground/5 text-emerald-600 sm:size-10">
              <Icon className="size-4 sm:size-5" aria-hidden />
            </span>
          )}
          <span className="min-w-0">
            {title && (
              <span className="flex items-center gap-2">
                <span className="text-base font-semibold text-foreground sm:text-lg">{title}</span>
                {asSummary ? (
                  <ChevronDown
                    className="parent-collapse-chevron size-4 shrink-0 text-foreground/45"
                    aria-hidden
                  />
                ) : null}
              </span>
            )}
            {description && (
              <span className="mt-1 block text-xs leading-relaxed text-foreground/55 sm:text-sm">
                {description}
              </span>
            )}
          </span>
        </span>
        {action ? <span className="shrink-0">{action}</span> : null}
      </Tag>
    );
  };

  if (collapsible && !href) {
    return (
      <details className={`parent-collapse group ${shell}`} open={defaultOpen}>
        <div className="p-4 sm:p-6">{header(true)}</div>
        <div className="px-4 pb-4 sm:px-6 sm:pb-6">{children}</div>
      </details>
    );
  }

  const content = (
    <section className={`${shell} p-4 sm:p-6`}>
      {(title || action) && <div className="mb-4 sm:mb-5">{header(false)}</div>}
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
