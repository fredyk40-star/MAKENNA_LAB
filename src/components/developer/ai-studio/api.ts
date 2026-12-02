import type { ApiError, ListEnvelope, OptionRecord } from "./types";

export const controlClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/30 transition focus:border-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-50";

export const sectionClass = `${controlClass} appearance-none`;

const allowedSections = [
  "title",
  "introduction",
  "objectives",
  "explanations",
  "examples",
  "activities",
  "summary",
  "revisionQuestions",
  "quizQuestions",
  "worksheets",
  "revisionNotes",
  "flashcards",
  "vocabulary",
  "additionalExamples",
] as const;

/** Only sections that actually exist in the selected content can be regenerated. */
export function sectionsFor(content: Record<string, unknown>): string[] {
  const allowed = new Set<string>(allowedSections);
  return Object.keys(content).filter((key) => allowed.has(key));
}

export async function getJson<T extends { ok?: boolean; error?: ApiError }>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  const data = (await response.json()) as T;
  if (!response.ok || data.ok === false) {
    throw new Error(data.error?.message ?? "Unable to load data.");
  }
  return data;
}

export function messageFrom(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (error && typeof error === "object" && "error" in error) {
    const apiError = (error as { error?: ApiError }).error;
    if (apiError?.message) return apiError.message;
  }
  return fallback;
}

export function listUrl(
  path: string,
  params: { page: number; pageSize: number; search?: string; filter?: string },
): string {
  const query = new URLSearchParams({ page: String(params.page), pageSize: String(params.pageSize) });
  if (params.search) query.set("search", params.search);
  if (params.filter) query.set("filter", params.filter);
  return `${path}?${query.toString()}`;
}

const MAX_OPTION_PAGES = 20;

/** Loads every page of a lookup list so dependent selects never miss rows past the first 100. */
export async function loadOptions(path: string, filter?: string): Promise<OptionRecord[]> {
  const items: OptionRecord[] = [];
  for (let page = 1; page <= MAX_OPTION_PAGES; page += 1) {
    const data = await getJson<ListEnvelope<OptionRecord>>(listUrl(path, { page, pageSize: 100, filter }));
    items.push(...(data.items ?? []));
    if (page >= (data.pagination?.totalPages ?? 1)) break;
  }
  return items;
}

export function optionLabel(item: OptionRecord): string {
  return item.name?.trim() || item.code?.trim() || item.description?.trim() || item.id;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function statusClass(status: string): string {
  switch (status) {
    case "completed":
    case "approved":
    case "safe":
      return "border-emerald-400/30 bg-emerald-400/10 text-emerald-200";
    case "running":
    case "review":
      return "border-sky-400/30 bg-sky-400/10 text-sky-200";
    case "queued":
    case "draft":
      return "border-emerald-400/30 bg-emerald-400/10 text-emerald-200";
    case "failed":
    case "rejected":
    case "blocked":
      return "border-rose-400/30 bg-rose-400/10 text-rose-200";
    case "published":
      return "border-amber-400/30 bg-amber-400/10 text-amber-200";
    default:
      return "border-foreground/15 bg-foreground/5 text-foreground/60";
  }
}
