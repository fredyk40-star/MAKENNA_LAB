import type { ReactNode } from "react";

import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { requireDeveloperPage } from "@/lib/developer/context";

/** Server-side authentication boundary shared by every developer page. */
export async function DeveloperPage({
  eyebrow,
  title,
  description,
  permission = "developer.dashboard.read",
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  permission?: string;
  children: ReactNode;
}) {
  const context = await requireDeveloperPage(permission);
  return (
    <DeveloperShell user={context.user} eyebrow={eyebrow} title={title} description={description}>
      {children}
    </DeveloperShell>
  );
}
