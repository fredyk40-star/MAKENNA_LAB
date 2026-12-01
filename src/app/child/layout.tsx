import type { ReactNode } from "react";

import { ChildPortalShell } from "@/components/child/ChildPortalShell";
import { getCurrentChildId } from "@/lib/auth/child-session";
import { resolveChildTheme } from "@/lib/child-customization";
import { getChildCustomization } from "@/services/child-customization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ChildLayout({ children }: { children: ReactNode }) {
  const childId = await getCurrentChildId();
  const customization = childId ? await getChildCustomization(childId) : null;

  return (
    <ChildPortalShell
      authenticated={Boolean(childId)}
      theme={resolveChildTheme(customization?.theme)}
      avatarId={customization?.avatarId}
      firstName={customization?.firstName}
    >
      {children}
    </ChildPortalShell>
  );
}
