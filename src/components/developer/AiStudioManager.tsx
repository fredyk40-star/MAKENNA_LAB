"use client";

import { useCallback, useEffect, useState } from "react";

import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { GeneratedContentReview } from "@/components/developer/ai-studio/GeneratedContentReview";
import { GenerationForm } from "@/components/developer/ai-studio/GenerationForm";
import { JobQueue } from "@/components/developer/ai-studio/JobQueue";
import { PromptVersionManager } from "@/components/developer/ai-studio/PromptVersionManager";
import { StudioStatusCard } from "@/components/developer/ai-studio/StudioStatusCard";
import type { ApiError, StudioConfig } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { resourceConfigs } from "@/lib/developer/ui-config";
import type { ResourceUiConfig } from "@/lib/developer/ui-config";

/** Read-only oversight of moderation events. Resolution stays on the dedicated endpoint. */
const safetyEventsConfig: ResourceUiConfig = {
  key: "aiSafetyEvents",
  title: "Safety events",
  description: "Moderation blocks recorded by the AI studio. No secrets are stored in these records.",
  api: "/api/developer/ai/safety-events",
  searchPlaceholder: "Search safety events…",
  filters: [
    { value: "", label: "All events" },
    { value: "unresolved", label: "Unresolved" },
    { value: "resolved", label: "Resolved" },
    { value: "high", label: "High severity" },
  ],
  fields: [],
  columns: [
    { key: "eventType", label: "Event" },
    { key: "severity", label: "Severity", kind: "status" },
    { key: "userEmail", label: "Account" },
    { key: "details", label: "Details", kind: "json" },
    { key: "resolved", label: "Resolved", kind: "boolean" },
    { key: "createdAt", label: "When", kind: "date" },
  ],
  allowCreate: false,
  allowEdit: false,
  allowDelete: false,
};

export function AiStudioManager() {
  const auth = useAuthFetch();
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const response = await fetch("/api/developer/ai/config", { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as { ok?: boolean; config?: StudioConfig; error?: ApiError };
      if (!response.ok || data.ok === false || !data.config) {
        throw new Error(data.error?.message ?? "Unable to load AI studio configuration.");
      }
      setConfig(data.config);
      setConfigError("");
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : "Unable to load AI studio configuration.");
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadConfig());
  }, [loadConfig, refreshToken]);

  const refreshAll = useCallback(() => {
    setRefreshToken((current) => current + 1);
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6">
      <DeveloperCsrfNotice csrfError={auth.csrfError} />

      <StudioStatusCard
        config={config}
        loading={configLoading}
        error={configError}
        onRefresh={refreshAll}
      />

      <div className="grid gap-6 2xl:grid-cols-2 [&>*]:min-w-0">
        <GenerationForm auth={auth} config={config} onGenerated={refreshAll} />
        <PromptVersionManager auth={auth} config={config} refreshToken={refreshToken} onChanged={refreshAll} />
      </div>

      <JobQueue refreshToken={refreshToken} />

      <GeneratedContentReview
        auth={auth}
        refreshToken={refreshToken}
        configured={Boolean(config?.configured)}
        onChanged={refreshAll}
      />

      <div className="grid gap-6 2xl:grid-cols-2 [&>*]:min-w-0">
        <DeveloperCard
          title="Models"
          description="Provider and model configuration. Secret-like config keys are masked in responses."
        >
          <ResourceManager config={resourceConfigs.aiModels} />
        </DeveloperCard>
        <DeveloperCard title="Safety oversight" description="Read-only view of moderation events from real generation jobs.">
          <ResourceManager config={safetyEventsConfig} />
        </DeveloperCard>
      </div>
    </div>
  );
}
