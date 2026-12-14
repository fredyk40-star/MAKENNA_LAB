"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/auth/AuthFields";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { Modal } from "@/components/shared/Modal";
import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { Pagination } from "@/lib/developer/dto";
import type { ResourceUiConfig, UiField } from "@/lib/developer/ui-config";
import { Download, ListChecks, Network, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";

type Row = Record<string, unknown> & { id: string };
type Message = { tone: "success" | "error" | "info"; text: string } | null;

function initialValue(field: UiField): string | boolean {
  if (field.type === "boolean") return false;
  return "";
}

function displayValue(field: UiField, value: unknown): string | boolean {
  if (field.type === "boolean") return Boolean(value);
  if (value === null || value === undefined || value === "") return "";
  if (field.type === "json") {
    return typeof value === "string" ? value : JSON.stringify(value, null, 2);
  }
  if (field.type === "datetime") {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 16);
  }
  return String(value);
}

function cell(value: unknown, kind?: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (kind === "boolean") return value ? "Yes" : "No";
  if (kind === "date") {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
  }
  if (kind === "json") return JSON.stringify(value);
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  return text.length > 90 ? `${text.slice(0, 87)}…` : text;
}

export function ResourceManager({
  config,
  refreshSignal,
}: {
  config: ResourceUiConfig;
  /** Optional external trigger that reloads the current page of rows. */
  refreshSignal?: number;
}) {
  const [items, setItems] = useState<Row[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [dynamicOptions, setDynamicOptions] = useState<Record<string, { value: string; label: string }[]>>({});
  const { post, patch, del, ready, csrfError } = useAuthFetch();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (filter) params.set("filter", filter);
    return `${config.api}?${params.toString()}`;
  }, [config.api, debouncedSearch, filter, page]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch(url, { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as {
        ok?: boolean;
        items?: Row[];
        pagination?: Pagination;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load records.");
      }
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items!.some((row) => row.id === id)));
      setPagination(data.pagination ?? { page: 1, pageSize: 20, total: 0, totalPages: 1 });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load records.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshKey, refreshSignal]);

  function openCreate() {
    setCreating(true);
    setEditing(null);
    setFieldErrors({});
    setForm(Object.fromEntries(config.fields.map((field) => [field.name, initialValue(field)])));
    void config.fields
      .filter((field) => field.optionsEndpoint)
      .forEach((field) => void loadFieldOptions(field));
  }

  function openEdit(row: Row) {
    setCreating(false);
    setEditing(row);
    setFieldErrors({});
    setForm(
      Object.fromEntries(
        config.fields.map((field) => [field.name, displayValue(field, row[field.name])]),
      ),
    );
    void config.fields
      .filter((field) => field.optionsEndpoint)
      .forEach((field) => void loadFieldOptions(field));
  }

  async function loadFieldOptions(field: UiField) {
    if (!field.optionsEndpoint) return;
    try {
      const response = await fetch(`${field.optionsEndpoint}?page=1&pageSize=100`, { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as { ok?: boolean; items?: Array<Record<string, unknown>> };
      const labelKey = field.optionsLabelKey ?? "name";
      const options = (data.items ?? []).map((item) => ({ value: String(item.id), label: String(item[labelKey] ?? item.id) }));
      setDynamicOptions((current) => ({ ...current, [field.name]: options }));
    } catch {
      setDynamicOptions((current) => ({ ...current, [field.name]: [] }));
    }
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setForm({});
  }

  /** Notification badges read the same records, so let them refresh too. */
  function announceMutation() {
    if (config.key === "notifications") {
      window.dispatchEvent(new Event("makenna:developer-notifications-read"));
    }
  }

  function toggleRow(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  function toggleAll() {
    setSelectedIds((current) =>
      current.length === items.length ? [] : items.map((row) => row.id),
    );
  }

  async function runBulkAction(action: NonNullable<ResourceUiConfig["bulkActions"]>[number]) {
    if (!ready || bulkBusy || selectedIds.length === 0) return;
    if (!window.confirm(action.confirm.replace("{count}", String(selectedIds.length)))) return;
    setBulkBusy(true);
    setMessage(null);
    const result = await post(`${config.api}/bulk`, { action: action.action, ids: selectedIds });
    setBulkBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Bulk action failed. Please try again." });
      return;
    }
    const affected = typeof result.affected === "number" ? result.affected : selectedIds.length;
    const failed = typeof result.failed === "number" ? result.failed : 0;
    setMessage({
      tone: failed > 0 ? "info" : "success",
      text: `${action.label}: ${affected} record(s) updated${failed > 0 ? `, ${failed} skipped` : ""}.`,
    });
    setSelectedIds([]);
    announceMutation();
    setRefreshKey((key) => key + 1);
  }

  function payload(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const field of config.fields) {
      const value = form[field.name] ?? initialValue(field);
      if (field.type === "boolean") result[field.name] = Boolean(value);
      else if (field.type === "number") {
        // Leave a blank optional number out of the payload so schema defaults
        // apply on create and the stored value is untouched on edit. Sending 0
        // would fail minimums such as age 3 or a 30-second time limit.
        if (String(value).trim() === "") continue;
        result[field.name] = Number(value);
      } else result[field.name] = value;
    }
    return result;
  }

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    setFieldErrors({});
    const target = editing ? `${config.api}/${encodeURIComponent(editing.id)}` : config.api;
    const result = editing ? await patch(target, payload()) : await post(target, payload());
    setBusy(false);
    const error = (result.error as { fields?: Record<string, string> } | undefined) ?? undefined;
    if (!result.ok) {
      setFieldErrors(error?.fields ?? {});
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to save record." });
      return;
    }
    setMessage({ tone: "success", text: editing ? "Record updated." : "Record created." });
    closeForm();
    announceMutation();
    setRefreshKey((key) => key + 1);
  }

  /** Exports the rows on screen; no extra request, so filters and paging match. */
  function exportCsv() {
    if (items.length === 0) return;
    const escape = (value: unknown) => {
      const text = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
      return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    };
    const header = [...config.columns.map((column) => column.label), "ID"];
    const rows = items.map((row) => [...config.columns.map((column) => escape(row[column.key])), escape(row.id)]);
    const csv = [header, ...rows].map((line) => line.join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${config.key}-page-${pagination.page}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function confirmDelete() {
    if (!deleting || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await del(`${config.api}/${encodeURIComponent(deleting.id)}`);
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to delete record." });
      return;
    }
    setDeleting(null);
    setMessage({ tone: "success", text: "Record deleted." });
    announceMutation();
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:gap-3 sm:p-4">
        <label className="relative w-full min-w-0 flex-1 basis-full sm:w-auto sm:min-w-[220px] sm:basis-auto">
          <span className="sr-only">Search {config.title}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={config.searchPlaceholder}
            className="w-full rounded-xl border border-foreground/15 bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/50"
          />
        </label>
        {config.filters.length > 0 && (
          <select
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
            aria-label="Filter records"
            className="min-w-0 max-w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
          >
            {config.filters.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground/70 transition hover:text-foreground"
        >
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
        <ProgressMorphButton
          onClick={exportCsv}
          autoComplete
          label="Export CSV"
          completeLabel="CSV ready"
          icon={<Download className="size-4" aria-hidden />}
          disabled={items.length === 0}
          className="rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground/70 transition hover:text-foreground"
        />
        {config.allowCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20"
          >
            <Plus className="size-4" aria-hidden /> Add {config.title.replace(/s$/, "")}
          </button>
        )}
        {(config.rowLink || config.additionalRowLink) && (
          <span className="inline-flex basis-full items-center gap-1.5 text-xs text-foreground/40">
            <ListChecks className="size-3.5" aria-hidden />
            Use the related-action icons on a row to open its detailed editor.
          </span>
        )}
      </div>

      {loadError && <Alert tone="error">{loadError}</Alert>}

      {config.bulkActions && config.bulkActions.length > 0 && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-3 sm:gap-3">
          <span className="text-sm font-medium text-foreground/80">{selectedIds.length} selected</span>
          {config.bulkActions.map((action) => (
            <button
              key={action.action}
              type="button"
              disabled={!ready || bulkBusy}
              onClick={() => void runBulkAction(action)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
                action.tone === "danger"
                  ? "border-rose-400/30 bg-rose-400/10 text-rose-600 hover:bg-rose-400/20"
                  : "border-emerald-400/30 bg-emerald-400/10 text-emerald-600 hover:bg-emerald-400/20"
              }`}
            >
              {bulkBusy ? "Working…" : action.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="ml-auto text-xs text-foreground/50 underline"
          >
            Clear selection
          </button>
        </div>
      )}

      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-foreground/10 bg-card">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="h-10 animate-pulse rounded-lg bg-foreground/5" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <DeveloperEmptyState
              title={`No ${config.title.toLowerCase()} found`}
              description="Adjust the search or create the first record."
            />
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full overflow-x-auto">
            <table className="responsive-table w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-card text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  {config.bulkActions && config.bulkActions.length > 0 && (
                    <th className="w-10 px-3 py-2.5 sm:px-4 sm:py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all rows on this page"
                        checked={items.length > 0 && selectedIds.length === items.length}
                        onChange={toggleAll}
                        className="size-4 accent-emerald-400"
                      />
                    </th>
                  )}
                  {config.columns.map((column) => (
                    <th key={column.key} className="px-3 py-2.5 font-medium sm:px-4 sm:py-3">{column.label}</th>
                  ))}
                  {(config.allowEdit || config.allowDelete || config.rowLink || config.additionalRowLink) && <th className="px-3 py-2.5 text-right font-medium sm:px-4 sm:py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((row) => (
                  <tr key={row.id} className="transition hover:bg-surface">
                    {config.bulkActions && config.bulkActions.length > 0 && (
                      <td data-label="Select" className="px-3 py-2.5 align-top sm:px-4 sm:py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${String(row.title ?? row.id)}`}
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleRow(row.id)}
                          className="size-4 accent-emerald-400"
                        />
                      </td>
                    )}
                    {config.columns.map((column) => (
                      <td key={column.key} data-label={column.label} className="px-3 py-2.5 align-top text-foreground/75 sm:px-4 sm:py-3">
                        {column.kind === "status" ? (
                          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-xs capitalize text-emerald-600">
                            {cell(row[column.key], column.kind).replaceAll("_", " ")}
                          </span>
                        ) : column.kind === "boolean" ? (
                          <span className={row[column.key] ? "text-emerald-600" : "text-foreground/40"}>
                            {cell(row[column.key], column.kind)}
                          </span>
                        ) : (
                          cell(row[column.key], column.kind)
                        )}
                      </td>
                    ))}
                    {(config.allowEdit || config.allowDelete || config.rowLink || config.additionalRowLink) && (
                      <td data-label="Actions" className="px-3 py-2.5 text-right sm:px-4 sm:py-3">
                        <div className="inline-flex gap-2">
                          {config.rowLink && (
                            <Link
                              href={config.rowLink.hrefTemplate.replace("{id}", encodeURIComponent(row.id))}
                              aria-label={`${config.rowLink.label}: ${String(row.title ?? row.id)}`}
                              title={config.rowLink.label}
                              className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-sky-400/40 hover:text-sky-600"
                            >
                              <ListChecks className="size-3.5" aria-hidden />
                            </Link>
                          )}
                          {config.additionalRowLink && (
                            <Link
                              href={config.additionalRowLink.hrefTemplate.replace("{id}", encodeURIComponent(row.id))}
                              aria-label={`${config.additionalRowLink.label}: ${String(row.title ?? row.id)}`}
                              title={config.additionalRowLink.label}
                              className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-violet-400/40 hover:text-violet-200"
                            >
                              <Network className="size-3.5" aria-hidden />
                            </Link>
                          )}
                          {config.allowEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              aria-label={`Edit ${config.title}`}
                              className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-emerald-400/40 hover:text-emerald-600"
                            >
                              <Pencil className="size-3.5" aria-hidden />
                            </button>
                          )}
                          {config.allowDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleting(row)}
                              aria-label={`Delete ${config.title}`}
                              className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-rose-400/40 hover:text-rose-600"
                            >
                              <Trash2 className="size-3.5" aria-hidden />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex flex-col gap-3 text-sm text-foreground/55 sm:flex-row sm:items-center sm:justify-between">
          <span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} records</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={pagination.page <= 1}
              className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              disabled={pagination.page >= pagination.totalPages}
              className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {(creating || editing) && (
        <Modal onClose={closeForm}>
          <form
            onSubmit={submitForm}
            className="flex max-h-[calc(100dvh-4rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-surface-border bg-surface shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-surface-border px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {editing ? `Edit ${config.title.toLowerCase()}` : `Create ${config.title.toLowerCase()}`}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">Changes are stored in the platform database.</p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close"
                className="rounded-lg border border-surface-border p-2 text-foreground/60 transition hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {config.fields.map((field) =>
                  field.type === "boolean" ? (
                    <label key={field.name} className="flex items-center gap-2 self-end pb-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(form[field.name])}
                        onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.checked }))}
                        className="size-4 rounded border-surface-border accent-emerald-400"
                      />
                      <span className="text-sm font-medium text-foreground/80">
                        {field.label}{field.required && <span className="text-rose-600"> *</span>}
                      </span>
                    </label>
                  ) : (
                    <label
                      key={field.name}
                      className={field.type === "textarea" || field.type === "json" ? "sm:col-span-2" : ""}
                    >
                      <span className="mb-1.5 block text-sm font-medium text-foreground/80">
                        {field.label}{field.required && <span className="text-rose-600"> *</span>}
                      </span>
                      {field.type === "select" ? (
                        <AdaptiveSelect
                          id={`resource-field-${field.name}`}
                          label={field.label}
                          value={String(form[field.name] ?? "")}
                          onChange={(value) => setForm((current) => ({ ...current, [field.name]: value }))}
                          options={(field.options ?? dynamicOptions[field.name] ?? []).map((option) => ({
                            id: option.value,
                            label: option.label,
                          }))}
                          placeholder="Select…"
                          className="w-full rounded-xl border border-surface-border bg-input px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/60"
                          required={field.required}
                        />
                      ) : field.type === "textarea" || field.type === "json" ? (
                        <textarea
                          value={String(form[field.name] ?? "")}
                          onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                          rows={field.type === "json" ? 5 : 4}
                          placeholder={field.placeholder}
                          className="w-full rounded-xl border border-surface-border bg-input px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15"
                        />
                      ) : (
                        <input
                          type={field.type === "number" ? "number" : field.type === "datetime" ? "datetime-local" : "text"}
                          value={String(form[field.name] ?? "")}
                          onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                          placeholder={field.placeholder}
                          className="w-full rounded-xl border border-surface-border bg-input px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15"
                        />
                      )}
                      {field.help && <span className="mt-1.5 block text-xs text-muted-foreground">{field.help}</span>}
                      {fieldErrors[field.name] && <span className="mt-1.5 block text-xs text-rose-600">{fieldErrors[field.name]}</span>}
                    </label>
                  ),
                )}
              </div>
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-surface-border bg-surface px-4 py-4 sm:px-6">
              <button type="button" onClick={closeForm} className="rounded-xl border border-surface-border px-4 py-2.5 text-sm text-foreground/70 transition hover:text-foreground">Cancel</button>
              <button type="submit" disabled={!ready || busy} className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40">
                {busy ? "Saving…" : editing ? "Save changes" : "Create record"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal onClose={() => setDeleting(null)}>
          <div className="w-full max-w-md rounded-3xl border border-rose-400/25 bg-surface p-5 shadow-2xl sm:p-6">
            <h2 className="text-lg font-semibold text-foreground">Delete this record?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              This permanently removes the selected {config.title.toLowerCase()} and related dependent rows. This action is audited.
            </p>
            <div className="mt-5 flex justify-end gap-3 sm:mt-6">
              <button type="button" onClick={() => setDeleting(null)} className="rounded-xl border border-surface-border px-4 py-2.5 text-sm text-foreground/70">Cancel</button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={!ready || busy}
                className="rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
