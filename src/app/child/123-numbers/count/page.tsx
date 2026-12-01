import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import CountObjects from "./count-objects";

export const metadata: Metadata = {
  title: "Count Objects – 123 Numbers World",
  description: "Practise counting familiar objects and comparing groups.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CountObjectsPage() {
  await requireChildPageUser();
  return <CountObjects />;
}
