import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { RolePermissionsPanel } from "@/components/developer/RolePermissionsPanel";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Roles | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function RolesPage() {
  return (
    <DeveloperPage
      eyebrow="Access control"
      title="Roles and permissions"
      description="Manage platform roles and the developer permissions granted to each role."
    >
      <ResourceManager config={resourceConfigs.roles} />
      <RolePermissionsPanel />
    </DeveloperPage>
  );
}
