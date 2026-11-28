import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { UserManager } from "@/components/developer/UserManager";

export const metadata: Metadata = { title: "Users | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperUsersPage() {
  return (
    <DeveloperPage
      eyebrow="Account administration"
      title="Parent users"
      description="Search accounts, suspend or restore access, and process verified deletion requests."
    >
      <UserManager />
    </DeveloperPage>
  );
}
