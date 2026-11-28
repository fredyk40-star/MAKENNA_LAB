import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Audit logs | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAuditLogsPage() {
  return (
    <DeveloperPage
      eyebrow="Security"
      title="Audit logs"
      description="Read-only trail of sensitive developer actions. Details containing secrets are redacted before storage."
    >
      <ResourceManager config={resourceConfigs.auditLogs} />
    </DeveloperPage>
  );
}
