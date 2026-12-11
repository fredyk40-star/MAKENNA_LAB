import type { Metadata } from "next";

import { OfflineLessonReadClient } from "@/components/pwa/OfflineLessonReadClient";
import { OfflineLessonReader } from "@/components/pwa/OfflineLessonReader";

export const metadata: Metadata = {
  title: "Saved lessons",
  description: "Read MAKENNA LAB lessons you saved on this device, even offline.",
};

export default async function SavedLessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return (
    <main className="flex-1 bg-background text-foreground">
      {id ? <OfflineLessonReadClient /> : <OfflineLessonReader />}
    </main>
  );
}
