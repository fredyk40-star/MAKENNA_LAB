"use client";

import { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";

import { Alert, CheckboxField, Field, TextInput } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { AiTutorConfigDto } from "@/lib/student/dto";

type NumericKey = Exclude<keyof AiTutorConfigDto, "moderationEnabled">;

const NUMERIC_FIELDS: Array<{ key: NumericKey; label: string; hint: string }> = [
  {
    key: "hourlyMessageLimit",
    label: "Hourly message limit",
    hint: "Student questions allowed in a one-hour window.",
  },
  {
    key: "dailyMessageLimit",
    label: "Daily message limit",
    hint: "Student questions allowed in one day.",
  },
  {
    key: "dailyTokenLimit",
    label: "Daily token limit",
    hint: "Combined answer length allowed in one day.",
  },
  {
    key: "maxHistoryMessages",
    label: "History messages in context",
    hint: "Earlier chat messages the tutor may use for context.",
  },
  {
    key: "retentionDays",
    label: "Chat retention (days)",
    hint: "How long student tutor chats are kept.",
  },
  {
    key: "maxConversationMessages",
    label: "Maximum messages per chat",
    hint: "Stored messages allowed in one student chat.",
  },
];

export function TutorLimitsForm() {
  const { patch, ready, csrfError } = useAuthFetch();
  const [config, setConfig] = useState<AiTutorConfigDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/developer/ai/tutor/config", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        config?: AiTutorConfigDto;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.config) {
        throw new Error(data.error?.message ?? "Unable to load tutor limits.");
      }
      setConfig(data.config);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load tutor limits.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function updateNumber(key: NumericKey, value: string) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    setConfig((current) => (current ? { ...current, [key]: parsed } : current));
    setSaved(false);
    setError(null);
  }

  function updateModeration(checked: boolean) {
    setConfig((current) => (current ? { ...current, moderationEnabled: checked } : current));
    setSaved(false);
    setError(null);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config || !ready || busy) return;
    setBusy(true);
    setError(null);
    setSaved(false);

    try {
      const result = await patch("/api/developer/ai/tutor/config", config);
      if (!result.ok) {
        throw new Error(result.error?.message ?? "Unable to save tutor limits.");
      }
      const updated = result.config as AiTutorConfigDto | undefined;
      setConfig(updated ?? config);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save tutor limits.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4" suppressHydrationWarning>
      <div aria-live="polite">
        {saved && <Alert tone="success">Tutor limits saved.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
      </div>
      <DeveloperCsrfNotice csrfError={csrfError} />

      {loading ? (
        <div className="h-32 animate-pulse rounded-xl bg-foreground/5" />
      ) : !config ? (
        <Alert tone="info">Tutor limits could not be loaded. Refresh this page to try again.</Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {NUMERIC_FIELDS.map((field) => (
              <Field key={field.key} label={field.label} htmlFor={`tutor-${field.key}`} hint={field.hint}>
                <TextInput
                  id={`tutor-${field.key}`}
                  type="number"
                  min={1}
                  step={1}
                  value={config[field.key]}
                  onChange={(event) => updateNumber(field.key, event.target.value)}
                  disabled={busy}
                />
              </Field>
            ))}
          </div>

          <CheckboxField
            id="tutor-moderation"
            checked={config.moderationEnabled}
            onChange={updateModeration}
          >
            Safety checks on student chat
          </CheckboxField>
          <p className="text-xs text-foreground/45">
            Limits apply to every student chat. Safety checks review typed questions and replies. No camera or audio is used.
          </p>

          <button
            type="submit"
            disabled={!ready || busy}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
          >
            <Save className="size-4" aria-hidden /> {busy ? "Saving…" : "Save tutor limits"}
          </button>
        </>
      )}
    </form>
  );
}
