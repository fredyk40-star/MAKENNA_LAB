import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberPatterns from "./number-patterns";

export const metadata: Metadata = {
  title: "Number Patterns – 123 Numbers World",
  description: "Explore skip counting, number sequences, and repeating object patterns.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberPatternsPage() {
  await requireChildPageUser();
  return <NumberPatterns />;
}
