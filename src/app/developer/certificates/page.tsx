import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Certificates | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function CertificatesPage() {
  return (
    <DeveloperPage
      eyebrow="Records"
      title="Certificates"
      description="Review certificates awarded to students from completed learning activity."
    >
      <ResourceManager config={resourceConfigs.certificates} />
    </DeveloperPage>
  );
}
