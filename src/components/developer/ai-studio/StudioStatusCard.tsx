"use client";

import { useState } from "react";
import { RefreshCw, Sparkles, TriangleAlert } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import type { StudioConfig } from "./types";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
      <p className="text-xs uppercase tracking-wide text-foreground/45">{label}</p>
      <p className="mt-1.5 truncate text-sm font-semibold text-foreground" title={value}>
        {value}
      </p>
    </div>
  );
}

type BackendHealth = { status: string; provider: string; configured: boolean } | null;

export function StudioStatusCard({
  config,
  loading,
  error,
  onRefresh,
}: {
  config: StudioConfig | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
}) {
  const [backendHealth, setBackendHealth] = useState<BackendHealth>(null);
  const [testingBackend, setTestingBackend] = useState(false);

  async function testBackend() {
    setTestingBackend(true);
    try {
      const response = await fetch("/api/developer/makenna/health", { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as {
        ok?: boolean;
        backend?: string;
        provider?: string;
        configured?: boolean;
        status?: string;
      };
      setBackendHealth({
        status: data.status ?? "unknown",
        provider: data.provider ?? "unknown",
        configured: Boolean(data.configured),
      });
    } catch {
      setBackendHealth({ status: "error", provider: "unknown", configured: false });
    } finally {
      setTestingBackend(false);
    }
  }

  const prompts = config?.prompts ?? [];
  const configured = Boolean(config?.configured);
  const providerName =
    config?.provider === "gemini" ? "Gemini" : config?.provider === "groq" ? "Groq" : "Makenna AI";
  const providerKey =
    config?.provider === "groq" ? "GROQ_API_KEY" : config?.provider === "makenna" ? "MAKENNA_AI_API_KEY" : "GEMINI_API_KEY";

  return (
    <DeveloperCard
      title="Studio status"
      description="Live generation readiness and active prompt versions."
      icon={Sparkles}
      tone="violet"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void testBackend()}
            disabled={testingBackend}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/70 transition hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${testingBackend ? "animate-spin" : ""}`} aria-hidden />
            {testingBackend ? "Testing…" : "Test backend"}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/70 transition hover:text-foreground"
          >
            <RefreshCw className="size-3.5" aria-hidden /> Refresh
          </button>
        </div>
      }
    >
      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

      {backendHealth && (
        <div className="mb-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
          <p className="text-sm text-foreground/75">
            Makenna AI backend: <span className={backendHealth.configured ? "font-semibold text-emerald-300" : "font-semibold text-amber-300"}>{backendHealth.status}</span>
            {" · provider "}
            {backendHealth.provider}
          </p>
        </div>
      )}

      {!configured && !loading && (
        <div className="mb-4">
          <Alert tone="error">
            <span className="inline-flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {config?.keyIssue ? (
                  <>
                    <strong className="font-semibold">{providerKey} is set but cannot be used.</strong>{" "}
                    {config.keyIssue}
                  </>
                ) : (
                  <>
                    <strong className="font-semibold">{providerKey} is missing or unavailable on the server.</strong>{" "}
                    Generation is disabled until the {providerName} key is configured (set AI_PROVIDER to switch
                    providers). No demo content is shown in its place.
                  </>
                )}
              </span>
            </span>
          </Alert>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Provider"
          value={loading ? "Loading…" : configured ? `${providerName} · connected` : `${providerName} · not configured`}
        />
        <Metric label="Model" value={config?.modelName || "—"} />
        <Metric
          label="Quotas"
          value={config ? `${config.hourlyJobLimit} jobs/hr · ${config.dailyTokenLimit.toLocaleString()} tokens/day` : "—"}
        />
        <Metric label="Active prompts" value={loading ? "Loading…" : `${prompts.length} version${prompts.length === 1 ? "" : "s"}`} />
      </div>

      <div className="mt-4 rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
        <h3 className="text-sm font-medium text-foreground">Active prompt versions</h3>
        {prompts.length === 0 ? (
          <p className="mt-2 text-sm text-foreground/50">
            No active prompts. Create and activate a version below before generating content.
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {prompts.map((prompt) => (
              <li
                key={`${prompt.generatorKey}:${prompt.code}`}
                className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-100"
              >
                <span className="font-medium">{prompt.generatorKey.replaceAll("_", " ")}</span>
                <span className="mx-1.5 text-emerald-300/50">·</span>
                <span>v{prompt.version}</span>
                <span className="ml-1.5 text-emerald-300/60" title={prompt.code}>
                  {prompt.code.slice(0, 14)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DeveloperCard>
  );
}
