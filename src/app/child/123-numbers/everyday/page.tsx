import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import EverydayMathematics from "./everyday-mathematics";

export const metadata: Metadata = {
  title: "Everyday Mathematics – 123 Numbers World",
  description: "Practise Ghana cedi money, telling time, weekdays, and daily routines.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function EverydayMathematicsPage() {
  await requireChildPageUser();
  return <EverydayMathematics />;
}
