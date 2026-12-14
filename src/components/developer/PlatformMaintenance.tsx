"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw, ShieldAlert, Wrench } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

const CONFIRMATION = "RESET DATABASE";

type SettingRow = { key: string; value?: unknown; redacted?: boolean };
type Preview = { developerAccounts: string[]; counts: Record<string, number> };
type ResetResult = {
  clearedTables: number;
  deletedRows: number;
  keptDeveloperAccounts: string[];
};

function humanize(key: string): string {
  return key.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

export function PlatformMaintenance() {
  const { patch, post, ready, csrfError } = useAuthFetch();

  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<
    { tone: "success" | "error"; text: string } | null
  >(null);

  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<
    { tone: "success" | "error"; text: string } | null
  >(null);
  const [resetResult, setResetResult] = useState<ResetResult | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/developer/settings", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        settings?: SettingRow[];
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to load maintenance settings.");
      }
      const rows = Array.isArray(data.settings) ? data.settings : [];
      const mode = rows.find((row) => row.key === "maintenance_mode")?.value;
      const savedMessage = rows.find((row) => row.key === "maintenance_message")?.value;
      setEnabled(mode === "on");
      setMessage(typeof savedMessage === "string" ? savedMessage : "");
    } catch (caught) {
      setSettingsNotice({
        tone: "error",
        text: caught instanceof Error ? caught.message : "Unable to load maintenance settings.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPreview = useCallback(async () => {
    setPreviewLoading(true);
    setPreviewError("");
    try {
      const response = await fetch("/api/developer/database/reset", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        developerAccounts?: string[];
        counts?: Record<string, number>;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to build the reset preview.");
      }
      setPreview({
        developerAccounts: data.developerAccounts ?? [],
        counts: data.counts ?? {},
      });
    } catch (caught) {
      setPreviewError(caught instanceof Error ? caught.message : "Unable to build the reset preview.");
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadSettings();
      void loadPreview();
    });
  }, [loadSettings, loadPreview]);

  async function applyMaintenance(nextEnabled: boolean) {
    if (!ready || saving) return;
    setSaving(true);
    setSettingsNotice(null);

    const modeResult = await patch("/api/developer/settings", {
      key: "maintenance_mode",
      value: nextEnabled ? "on" : "off",
    });
    if (!modeResult.ok) {
      setSaving(false);
      setSettingsNotice({
        tone: "error",
        text: modeResult.error?.message ?? "Unable to update maintenance mode.",
      });
      return;
    }

    const messageResult = await patch("/api/developer/settings", {
      key: "maintenance_message",
      value: message.trim(),
    });
    setSaving(false);
    if (!messageResult.ok) {
      setEnabled(nextEnabled);
      setSettingsNotice({
        tone: "error",
        text: messageResult.error?.message ?? "Maintenance mode changed, but the message was not saved.",
      });
      return;
    }
    setEnabled(nextEnabled);
    setSettingsNotice({
      tone: "success",
      text: nextEnabled
        ? "Maintenance mode is on. Parents, students and teachers now see the maintenance page."
        : "Maintenance mode is off. The platform is open again.",
    });
  }

  async function runReset(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || resetting || confirmation.trim().toUpperCase() !== CONFIRMATION) return;
    setResetting(true);
    setResetNotice(null);
    setResetResult(null);

    const result = await post("/api/developer/database/reset", { confirmation });
    setResetting(false);
    if (!result.ok) {
      setResetNotice({
        tone: "error",
        text: result.error?.message ?? "The database reset failed.",
      });
      return;
    }

    const data = result as unknown as ResetResult;
    setResetResult({
      clearedTables: data.clearedTables ?? 0,
      deletedRows: data.deletedRows ?? 0,
      keptDeveloperAccounts: data.keptDeveloperAccounts ?? [],
    });
    setConfirmation("");
    setEnabled(true);
    setResetNotice({
      tone: "success",
      text: "Database reset complete. Maintenance mode is on so you can review the empty platform before reopening.",
    });
    void loadSettings();
    void loadPreview();
  }

  const countEntries = Object.entries(preview?.counts ?? {}).filter(([, value]) => value > 0);
  const confirmationMatches = confirmation.trim().toUpperCase() === CONFIRMATION;

  return (
    <div className="space-y-4 sm:space-y-6">
      <DeveloperCard
        title="Maintenance mode"
        description="Close the parent, student and teacher portals while you work. The developer portal stays open."
        icon={Wrench}
        tone={enabled ? "amber" : "default"}
        action={
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
              enabled
                ? "border-amber-400/40 bg-amber-400/10 text-amber-600"
                : "border-emerald-400/40 bg-emerald-400/10 text-emerald-600"
            }`}
          >
            {enabled ? "Maintenance on" : "Platform open"}
          </span>
        }
      >
        <div className="space-y-4">
          {settingsNotice && <Alert tone={settingsNotice.tone}>{settingsNotice.text}</Alert>}
          <DeveloperCsrfNotice csrfError={csrfError} />
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl bg-foreground/5" />
          ) : (
            <>
              <label className="block text-sm text-foreground/60">
                Message shown on the maintenance page
                <textarea
                  rows={3}
                  maxLength={500}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="We are making a few improvements. Please check back soon."
                  className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-amber-400/50"
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void applyMaintenance(!enabled)}
                  disabled={!ready || saving}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40 ${
                    enabled
                      ? "bg-linear-to-r from-emerald-500 to-indigo-600"
                      : "bg-linear-to-r from-amber-500 to-orange-600"
                  }`}
                >
                  {enabled ? "Turn off maintenance & save message" : "Turn on maintenance & save message"}
                </button>
              </div>
              <p className="text-xs text-foreground/40">
                Changes apply within a few seconds. Learners with the app open are sent to the maintenance
                page on their next request.
              </p>
            </>
          )}
        </div>
      </DeveloperCard>

      <DeveloperCard
        title="Danger zone: reset database"
        description="Permanently delete learners, parents, lessons, quizzes, AI records and audit history. Only developer accounts and the permissions they sign in with survive."
        icon={Database}
        tone="rose"
      >
        <div className="space-y-5">
          {resetNotice && <Alert tone={resetNotice.tone}>{resetNotice.text}</Alert>}

          <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-rose-600">
                <ShieldAlert className="size-4" aria-hidden />
                This cannot be undone
              </div>
              <button
                type="button"
                onClick={() => void loadPreview()}
                disabled={previewLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-2.5 py-1.5 text-xs text-foreground/60 hover:text-foreground disabled:opacity-40"
              >
                <RefreshCw className={`size-3.5 ${previewLoading ? "animate-spin" : ""}`} aria-hidden />
                Refresh
              </button>
            </div>

            {previewError ? (
              <p className="mt-3 text-sm text-rose-600">{previewError}</p>
            ) : previewLoading && !preview ? (
              <div className="mt-3 h-16 animate-pulse rounded-xl bg-foreground/5" />
            ) : preview ? (
              <>
                <p className="mt-3 text-xs text-foreground/55">
                  Kept:{" "}
                  {preview.developerAccounts.length > 0
                    ? preview.developerAccounts.join(", ")
                    : "no developer account found"}
                </p>
                {countEntries.length === 0 ? (
                  <p className="mt-3 text-sm text-foreground/45">No learner data left to delete.</p>
                ) : (
                  <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {countEntries.map(([key, value]) => (
                      <div key={key} className="rounded-xl border border-foreground/10 bg-card px-3 py-2">
                        <dt className="text-[11px] uppercase tracking-wide text-foreground/40">
                          {humanize(key)}
                        </dt>
                        <dd className="text-lg font-semibold text-foreground/85">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            ) : (
              <DeveloperEmptyState
                title="Preview unavailable"
                description="Refresh to see what the reset will delete."
              />
            )}
          </div>

          <form onSubmit={runReset} className="space-y-3">
            <label className="block text-sm text-foreground/60">
              Type <span className="font-mono text-rose-600">{CONFIRMATION}</span> to confirm
              <input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder={CONFIRMATION}
                className="mt-1 w-full rounded-xl border border-rose-400/25 bg-card px-3 py-2.5 font-mono text-sm text-foreground outline-none focus:border-rose-400/60"
              />
            </label>
            <button
              type="submit"
              disabled={!ready || resetting || !confirmationMatches}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {resetting ? "Wiping database…" : "Reset database"}
            </button>
            <p className="text-xs text-foreground/40">
              Maintenance mode is switched on automatically before the wipe, and the developer account,
              its session, MFA and permission catalogue are preserved. Run{" "}
              <span className="font-mono">npm run db:seed</span> afterwards to restore the lesson catalogue.
            </p>
          </form>

          {resetResult && (
            <div className="rounded-xl border border-foreground/10 bg-card p-4 text-sm text-foreground/70">
              <p className="font-medium text-foreground/85">Reset summary</p>
              <p className="mt-1">
                Cleared {resetResult.clearedTables} table{resetResult.clearedTables === 1 ? "" : "s"} and
                deleted {resetResult.deletedRows.toLocaleString()} row
                {resetResult.deletedRows === 1 ? "" : "s"}. Kept{" "}
                {resetResult.keptDeveloperAccounts.length} developer account
                {resetResult.keptDeveloperAccounts.length === 1 ? "" : "s"}.
              </p>
            </div>
          )}
        </div>
      </DeveloperCard>
    </div>
  );
}
