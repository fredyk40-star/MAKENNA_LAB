import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberTracing from "./number-tracing";

export const metadata: Metadata = {
  title: "Number Tracing & Writing – 123 Numbers World",
  description: "Practise tracing digits and writing number names.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberTracingPage() {
  await requireChildPageUser();
  return <NumberTracing />;
}
