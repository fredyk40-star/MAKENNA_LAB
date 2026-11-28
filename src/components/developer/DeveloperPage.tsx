import type { ReactNode } from "react";

import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { requireDeveloperPage } from "@/lib/developer/context";

/** Server-side authentication boundary shared by every developer page. */
export async function DeveloperPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const context = await requireDeveloperPage();
  return (
    <DeveloperShell user={context.user} eyebrow={eyebrow} title={title} description={description}>
      {children}
    </DeveloperShell>
  );
}
