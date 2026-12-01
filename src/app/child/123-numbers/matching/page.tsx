import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import MatchingGame from "./matching-game";

export const metadata: Metadata = {
  title: "Number & Quantity Matching – 123 Numbers World",
  description: "Match number symbols to ten-frames and groups of familiar objects.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberMatchingPage() {
  await requireChildPageUser();
  return <MatchingGame />;
}
