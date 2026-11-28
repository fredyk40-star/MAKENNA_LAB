import type { Metadata } from "next";

import { CurriculumImporter } from "@/components/developer/CurriculumImporter";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Curriculum import | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function CurriculumImportPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Controlled curriculum import"
      description="Validate and import source-backed curriculum records with duplicate detection and an audit trail."
    >
      <div className="space-y-5">
        <CurriculumImporter />
        <DeveloperCard title="Import history" description="Every completed import remains available for audit.">
          <ResourceManager config={resourceConfigs.curriculumImports} />
        </DeveloperCard>
      </div>
    </DeveloperPage>
  );
}
