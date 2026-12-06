/** Shared parsing for the parent progress and report period filters. */

export type ReportPeriod = "7d" | "30d" | "90d" | "all";

export const REPORT_PERIOD_OPTIONS: ReadonlyArray<{ value: ReportPeriod; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

/** Reads the first value of a repeated query parameter. */
export function singleParam(value?: string | string[] | null): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first?.trim() ? first.trim() : undefined;
}

export function parseReportPeriod(value?: string | string[] | null): ReportPeriod {
  const raw = singleParam(value);
  return REPORT_PERIOD_OPTIONS.some((option) => option.value === raw)
    ? (raw as ReportPeriod)
    : "all";
}

export function periodLabel(period: ReportPeriod): string {
  return REPORT_PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "All time";
}

/** Start of the selected period, or null for "all time". */
export function periodStart(period: ReportPeriod, now = new Date()): Date | null {
  const days = period === "7d" ? 7 : period === "30d" ? 30 : period === "90d" ? 90 : 0;
  return days === 0 ? null : new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}
