import type { Metadata } from "next";

import { OfflineLessonReader } from "@/components/pwa/OfflineLessonReader";

export const metadata: Metadata = {
  title: "Saved lessons",
  description: "Read MAKENNA LAB lessons you saved on this device, even offline.",
};

export default function SavedLessonsPage() {
  return (
    <main className="flex-1 bg-background text-foreground">
      <OfflineLessonReader />
    </main>
  );
}
