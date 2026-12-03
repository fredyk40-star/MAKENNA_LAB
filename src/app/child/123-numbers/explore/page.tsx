import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberLearning from "../learn/number-learning";

export const metadata: Metadata = {
  title: "Explore Number Ranges – 123 Numbers World",
  description: "Explore number symbols, names and quantities across many number ranges.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ExploreNumbersPage() {
  await requireChildPageUser();
  return <NumberLearning />;
}
