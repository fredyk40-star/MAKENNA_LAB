import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberNames from "./number-names";

export const metadata: Metadata = {
  title: "Number Names – 123 Numbers World",
  description: "Read, spell and listen to number names with interactive drills.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberNamesPage() {
  await requireChildPageUser();
  return <NumberNames />;
}
