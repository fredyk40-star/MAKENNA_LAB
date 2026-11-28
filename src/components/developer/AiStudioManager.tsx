"use client";

import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export function AiStudioManager() {
  return (
    <div className="space-y-6">
      <DeveloperCard title="Prompts" description="Versioned system prompts and user templates. Store no credentials in prompt text.">
        <ResourceManager config={resourceConfigs.aiPrompts} />
      </DeveloperCard>
      <DeveloperCard title="Models" description="Provider and model configuration. Secret-like config keys are masked in responses.">
        <ResourceManager config={resourceConfigs.aiModels} />
      </DeveloperCard>
      <DeveloperCard title="Generation history" description="Real AI generation jobs recorded by the platform.">
        <ResourceManager config={resourceConfigs.aiJobs} />
      </DeveloperCard>
    </div>
  );
}
