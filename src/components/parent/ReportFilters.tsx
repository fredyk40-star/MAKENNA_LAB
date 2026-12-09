import { SlidersHorizontal } from "lucide-react";

import type { ChildDto } from "@/lib/parent/dto";
import { REPORT_PERIOD_OPTIONS, type ReportPeriod } from "@/lib/parent/report-filters";

/**
 * Plain GET form so the filters work before hydration and always produce a
 * shareable URL. Submitting resets nothing else on the page.
 */
export function ReportFilters({
  action,
  childOptions,
  childId,
  period,
}: {
  action: string;
  childOptions: ChildDto[];
  childId: string;
  period: ReportPeriod;
}) {
  const selectClass =
    "w-full rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/60";

  return (
    <form
      method="get"
      action={action}
      className="no-print flex flex-wrap items-end gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4"
    >
      <label className="flex w-full min-w-0 flex-1 basis-full flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground/45 sm:w-auto sm:min-w-[190px] sm:basis-auto">
        Child
        <select name="childId" defaultValue={childId} className={selectClass}>
          <option value="">All children</option>
          {childOptions.map((child) => (
            <option key={child.id} value={child.id}>
              {child.firstName}
            </option>
          ))}
        </select>
      </label>

      <label className="flex w-full min-w-0 flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground/45 sm:w-auto sm:min-w-[160px]">
        Period
        <select name="period" defaultValue={period} className={selectClass}>
          {REPORT_PERIOD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-400/20"
      >
        <SlidersHorizontal className="size-4" aria-hidden /> Apply
      </button>
    </form>
  );
}
