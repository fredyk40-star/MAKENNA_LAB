import type { Metadata } from "next";

import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Curriculum taxonomy | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

const sections = [
  "educationLevels",
  "classes",
  "ageGroups",
  "curriculumSubjects",
  "strands",
  "subStrands",
  "contentStandards",
  "curriculumIndicators",
  "learningObjectives",
] as const;

export default function CurriculumTaxonomyPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Curriculum taxonomy"
      description="Manage the Ghana curriculum hierarchy. School classes and age groups are deliberately separate concepts."
    >
      <div className="space-y-5">
        {sections.map((key, index) => {
          const config = resourceConfigs[key];
          return (
            <DeveloperCard key={key} title={config.title} description={config.description}>
              <details open={index < 2}>
                <summary className="cursor-pointer text-sm font-medium text-emerald-600">Manage {config.title.toLowerCase()}</summary>
                <div className="mt-4">
                  <ResourceManager config={config} />
                </div>
              </details>
            </DeveloperCard>
          );
        })}
      </div>
    </DeveloperPage>
  );
}
