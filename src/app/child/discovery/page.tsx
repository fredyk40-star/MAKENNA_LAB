import type { Metadata } from "next";

import { DiscoveryWorld } from "@/components/child/DiscoveryWorld";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export const metadata: Metadata = {
  title: "Discovery World",
  description: "Explore nature, weather, healthy habits and Ghanaian communities.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function DiscoveryWorldPage() {
  await requireChildPageUser();
  return <DiscoveryWorld />;
}
