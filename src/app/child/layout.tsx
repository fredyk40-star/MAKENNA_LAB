import type { ReactNode } from "react";

import { ChildActivityResumeBanner } from "@/components/child/ChildActivityResumeBanner";
import { ChildPortalShell } from "@/components/child/ChildPortalShell";
import { getCurrentChildId } from "@/lib/auth/child-session";
import { resolveChildTheme } from "@/lib/child-customization";
import { getLatestChildActivitySession } from "@/services/child-activity-sessions";
import { getChildCustomization } from "@/services/child-customization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ChildLayout({ children }: { children: ReactNode }) {
  const childId = await getCurrentChildId();
  const [customization, resumeSession] = await Promise.all([
    childId
      ? getChildCustomization(childId).catch((error) => {
          console.error("[child-layout] customization lookup failed", error);
          return null;
        })
      : Promise.resolve(null),
    childId
      ? getLatestChildActivitySession(childId).catch((error) => {
          console.error("[child-layout] activity session lookup failed", error);
          return null;
        })
      : Promise.resolve(null),
  ]);

  return (
    <ChildPortalShell
      authenticated={Boolean(childId)}
      theme={resolveChildTheme(customization?.theme)}
      avatarId={customization?.avatarId}
      firstName={customization?.firstName}
      resumeBanner={childId ? <ChildActivityResumeBanner session={resumeSession} /> : null}
    >
      {children}
    </ChildPortalShell>
  );
}
