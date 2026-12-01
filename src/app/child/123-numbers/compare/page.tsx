import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberComparison from "./number-comparison";

export const metadata: Metadata = {
  title: "Compare Numbers – 123 Numbers World",
  description: "Compare quantities, use greater-than and less-than signs, and order numbers.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CompareNumbersPage() {
  await requireChildPageUser();
  return <NumberComparison />;
}
