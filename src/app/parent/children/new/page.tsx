import type { Metadata } from "next";

import { ChildProfileForm } from "@/components/parent/ChildProfileForm";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { getEligibilityPolicy } from "@/lib/parent/policy";
import { listSchoolClasses } from "@/services/parent";

export const metadata: Metadata = {
  title: "Add child",
};

export const dynamic = "force-dynamic";

export default async function NewChildPage() {
  const user = await requireParentPageUser();
  const [policy, classes] = await Promise.all([getEligibilityPolicy(), listSchoolClasses()]);

  return (
    <ParentShell
      user={user}
      eyebrow="New learner"
      title="Create a child profile"
      description="Add their birth date, school class and interests. A unique username and secure PIN are created for them."
      wide
    >
      <ChildProfileForm minAge={policy.minAge} maxAge={policy.maxAge} classes={classes} />
    </ParentShell>
  );
}
