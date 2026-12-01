import React from "react";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export const metadata: Metadata = {
  title: "ABC Learning World",
  description: "Alphabet learning portal for children",
};

export default async function ChildLearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireChildPageUser();

  return <div className="mx-auto max-w-5xl">{children}</div>;
}
