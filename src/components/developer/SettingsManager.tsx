"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { Save } from "lucide-react";

const ALLOWED_KEYS = ["child_eligibility_policy", "support_email", "maintenance_message"];

type SettingRow = { key: string; value: unknown; redacted?: boolean };
type SettingsData = { settings?: SettingRow[] | Record<string, unknown>; featureFlags?: unknown[] };

export function SettingsManager() {
  const { patch, ready, csrfError } = useAuthFetch();
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [selectedKey, setSelectedKey] = useState(ALLOWED_KEYS[0]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/developer/settings", { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as { ok?: boolean } & SettingsData & { error?: { message?: string } };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to load settings.");
      }
      if (Array.isArray(data.settings)) {
        setSettings(
          data.settings.map((row, index) => {
            const item = row as Partial<SettingRow> & { redacted?: boolean };
            const redacted = item.redacted === true || item.key === undefined;
            return {
              key: item.key ?? `secret-${index + 1}`,
              value: redacted ? "[redacted]" : item.value,
              redacted,
            };
          }),
        );
      } else if (data.settings && typeof data.settings === "object") {
        setSettings(
          Object.entries(data.settings).map(([key, item]) => ({
            key,
            value: item,
            redacted: typeof item === "object" && item !== null && "redacted" in item,
          })),
        );
      } else {
        setSettings([]);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function display(row: SettingRow): string {
    if (row.redacted) return "[redacted]";
    if (typeof row.value === "string") return row.value;
    return JSON.stringify(row.value);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    if (selectedKey === "child_eligibility_policy") {
      try {
        JSON.parse(value);
      } catch {
        setBusy(false);
        setMessage({ tone: "error", text: "Enter the child policy as valid JSON." });
        return;
      }
    }
    const result = await patch("/api/developer/settings", { key: selectedKey, value });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to save setting." });
      return;
    }
    setMessage({ tone: "success", text: "Setting saved." });
    await load();
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <DeveloperCard title="System settings" description="Only non-secret settings may be changed here. Secrets stay in environment variables.">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <DeveloperCsrfNotice csrfError={csrfError} />
        {error && <Alert tone="error">{error}</Alert>}
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-foreground/5" />
        ) : settings.length === 0 ? (
          <DeveloperEmptyState title="No settings found" description="Settings appear here once configured." />
        ) : (
          <div className="space-y-2">
            {settings.map((row) => (
              <div key={row.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-card px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground/80">{row.key}</p>
                  <p className="break-all text-xs text-foreground/45">{display(row)}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={save} className="mt-5 grid gap-4 border-t border-foreground/10 pt-5 sm:grid-cols-[220px_minmax(0,1fr)_auto] sm:items-end" suppressHydrationWarning>
          <label className="text-sm text-foreground/60">
            Setting
            <select
              value={selectedKey}
              onChange={(event) => setSelectedKey(event.target.value)}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
            >
              {ALLOWED_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
          </label>
          <label className="text-sm text-foreground/60">
            Value
            <textarea
              rows={2}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={selectedKey === "child_eligibility_policy" ? '{"minAge":5,"maxAge":15}' : "New value"}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
          </label>
          <button
            type="submit"
            disabled={!ready || busy}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
          >
            <Save className="size-4" aria-hidden /> Save
          </button>
        </form>
      </DeveloperCard>

      <DeveloperCard title="Feature flags" description="Gradual rollout controls managed through the same audited API as other catalogue records.">
        <ResourceManager config={resourceConfigs.featureFlags} />
      </DeveloperCard>
    </div>
  );
}
