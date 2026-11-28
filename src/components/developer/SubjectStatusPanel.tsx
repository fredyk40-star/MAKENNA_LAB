"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Subject = { id: string; code: string; name: string; isActive: boolean };

export function SubjectStatusPanel() {
  const { patch, ready, csrfError } = useAuthFetch();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/developer/subjects?page=1&pageSize=100", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        items?: Subject[];
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load subjects.");
      }
      setSubjects(data.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load subjects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function toggle(subject: Subject) {
    if (!ready || busyId) return;
    setBusyId(subject.id);
    setError(null);
    setMessage(null);
    const response = await patch(`/api/developer/subjects/${encodeURIComponent(subject.id)}/status`, {
      isActive: !subject.isActive,
    });
    setBusyId(null);
    if (!response.ok) {
      setError(response.error?.message ?? "Unable to update subject status.");
      return;
    }
    setMessage(`${subject.name} is now ${subject.isActive ? "inactive" : "active"}.`);
    await load();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Student availability</h2>
        <p className="mt-1 text-sm text-foreground/50">
          Inactive subjects and their lessons are hidden from students immediately.
        </p>
      </div>
      <DeveloperCsrfNotice csrfError={csrfError} />
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}

      {loading ? (
        <div className="h-20 animate-pulse rounded-xl bg-foreground/5" />
      ) : subjects.length === 0 ? (
        <DeveloperEmptyState title="No subjects found" description="Create a subject first." />
      ) : (
        <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-foreground/10">
          {subjects.map((subject) => (
            <div key={subject.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground/85">{subject.name}</p>
                <p className="font-mono text-xs text-foreground/40">{subject.code}</p>
              </div>
              <button
                type="button"
                onClick={() => void toggle(subject)}
                disabled={!ready || busyId === subject.id}
                className={
                  subject.isActive
                    ? "rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-200 disabled:opacity-40"
                    : "rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-xs font-semibold text-foreground/55 disabled:opacity-40"
                }
              >
                {busyId === subject.id ? "Saving…" : subject.isActive ? "Active · Deactivate" : "Inactive · Activate"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
