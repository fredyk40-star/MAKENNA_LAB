import type { Metadata } from "next";

import { OfflineTutorClient } from "@/components/pwa/OfflineTutorClient";

export const metadata: Metadata = {
  title: "Offline tutor",
  description: "Ask Makenna AI about lessons saved on this device, even without internet.",
};

export default function OfflineTutorPage() {
  return (
    <main className="flex-1 bg-background text-foreground">
      <OfflineTutorClient />
    </main>
  );
}
