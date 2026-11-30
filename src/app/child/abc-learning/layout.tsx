import React from "react";
import type { Metadata } from "next";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import OfflineStatusBanner from "@/components/OfflineStatusBanner";

export const metadata: Metadata = {
  title: "ABC Learning World",
  description: "Alphabet learning portal for children",
};

export default async function ChildLearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Ensure the child is authenticated before rendering the portal.
  await requireChildPageUser();

  return (
    <section className="min-h-screen bg-gradient-to-b from-indigo-100 via-purple-50 to-pink-100 p-4">
      <OfflineStatusBanner />
      {children}
    </section>
  );
}
