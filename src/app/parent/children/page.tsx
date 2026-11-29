import type { Metadata } from "next";

import { ChildrenList } from "@/components/parent/ChildrenList";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { listChildren } from "@/services/parent";

export const metadata: Metadata = {
  title: "Children",
};

export const dynamic = "force-dynamic";

export default async function ChildrenPage() {
  const user = await requireParentPageUser();
  const children = await listChildren(user.id);

  return (
    <ParentShell
      user={user}
      eyebrow="Family profiles"
      title="Your children"
      description="Create and manage learning profiles. You can pause access, reset PINs and choose permissions at any time."
    >
      <ChildrenList initialChildren={children} />
    </ParentShell>
  );
}
