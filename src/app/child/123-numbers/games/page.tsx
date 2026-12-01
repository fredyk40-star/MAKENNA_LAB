import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberGamesHub from "./number-games-hub";

export const metadata: Metadata = {
  title: "Mathematics Games – 123 Numbers World",
  description: "Play counting, number detective, ten-frame, and Ghana cedi market games.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberGamesPage() {
  await requireChildPageUser();
  return <NumberGamesHub />;
}
