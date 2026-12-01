import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberLearning from "./number-learning";

export const metadata: Metadata = {
  title: "Learn Numbers – 123 Numbers World",
  description: "Learn number symbols, names and quantities with interactive practice.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LearnNumbersPage() {
  await requireChildPageUser();
  return <NumberLearning />;
}
