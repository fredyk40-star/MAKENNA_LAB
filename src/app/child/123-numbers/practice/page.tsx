import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import NumberPractice from "./number-practice";

export const metadata: Metadata = {
  title: "Practice & Assessments – 123 Numbers World",
  description: "Take short number, counting, operations, shapes, and money quizzes.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function NumberPracticePage({
  searchParams,
}: {
  searchParams: Promise<{ mission?: string | string[] }>;
}) {
  await requireChildPageUser();
  const { mission } = await searchParams;
  return <NumberPractice dailyMission={mission === "1"} />;
}
