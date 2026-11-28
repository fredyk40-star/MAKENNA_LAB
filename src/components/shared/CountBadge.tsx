import { cn } from "@/lib/utils";

/**
 * Compact notification count. Returns nothing for zero so navigation rows do
 * not show meaningless dots. The accessible label always gives the full count.
 */
export function CountBadge({
  count,
  label,
  tone = "rose",
  className,
}: {
  count: number;
  label: string;
  tone?: "rose" | "amber" | "sky" | "emerald";
  className?: string;
}) {
  if (!Number.isFinite(count) || count <= 0) return null;

  const tones: Record<typeof tone, string> = {
    rose: "bg-rose-500 text-foreground",
    amber: "bg-amber-400 text-[#1a1200]",
    sky: "bg-sky-400 text-[#041422]",
    emerald: "bg-emerald-400 text-[#041b12]",
  };

  return (
    <span
      aria-label={`${count} ${label}`}
      title={`${count} ${label}`}
      className={cn(
        "inline-flex min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none shadow-sm",
        tones[tone],
        className,
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
