import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberOperations from "./number-operations";

export const metadata: Metadata = {
  title: "Addition & Subtraction – 123 Numbers World",
  description: "Practise adding, subtracting, and number bonds with visual objects.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberOperationsPage() {
  await requireChildPageUser();
  return <NumberOperations />;
}
