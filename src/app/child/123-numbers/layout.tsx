import type { ReactNode } from "react";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export default async function NumbersWorldLayout({ children }: { children: ReactNode }) {
  await requireChildPageUser();

  return <div className="mx-auto max-w-5xl">{children}</div>;
}
