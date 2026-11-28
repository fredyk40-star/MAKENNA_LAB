import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Certificate templates | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function CertificateTemplatesPage() {
  return (
    <DeveloperPage
      eyebrow="Engagement"
      title="Certificate templates"
      description="Define the milestone criteria that automatically issue certificates."
    >
      <ResourceManager config={resourceConfigs.certificateTemplates} />
    </DeveloperPage>
  );
}
