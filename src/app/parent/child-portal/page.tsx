import type { Metadata } from "next";

import { ChildPortalRequests } from "@/components/parent/ChildPortalRequests";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { getEligibilityPolicy } from "@/lib/parent/policy";
import {
  getParentProfileSummary,
  listParentChildRequests,
} from "@/services/child-account-requests";
import { listSchoolClasses } from "@/services/parent";

export const metadata: Metadata = {
  title: "Child portal",
};

export const dynamic = "force-dynamic";

export default async function ParentChildPortalPage() {
  const user = await requireParentPageUser();
  const [profile, requests, classes, policy] = await Promise.all([
    getParentProfileSummary(user.id),
    listParentChildRequests(user.id),
    listSchoolClasses(),
    getEligibilityPolicy(),
  ]);

  return (
    <ParentShell
      user={user}
      eyebrow="Child learning"
      title="The child portal"
      description="Your child learns in a separate space with their own kid- ID and PIN. Request an account here and track the developer's decision in one place."
      wide
    >
      <ChildPortalRequests
        parentName={profile.parentName}
        parentEmail={profile.parentEmail}
        initialRequests={requests}
        classes={classes}
        minAge={policy.minAge}
        maxAge={policy.maxAge}
      />
    </ParentShell>
  );
}
