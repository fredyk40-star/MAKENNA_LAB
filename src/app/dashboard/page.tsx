import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Parent dashboard",
};

export const dynamic = "force-dynamic";

/** The original dashboard route now points at the full Phase 5 parent portal. */
export default function DashboardPage() {
  redirect("/parent/dashboard");
}
