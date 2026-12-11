import type { Metadata } from "next";

import { OfflineLessonReadClient } from "@/components/pwa/OfflineLessonReadClient";

export const metadata: Metadata = {
  title: "Saved lesson",
  description: "Read a lesson you saved on this device.",
};

export default function SavedLessonReadPage() {
  return (
    <main className="flex-1 bg-background text-foreground">
      <OfflineLessonReadClient />
    </main>
  );
}
