import type { Metadata } from "next";

import { AlphabetManager } from "@/components/developer/AlphabetManager";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "Alphabet | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function AlphabetPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Alphabet"
      description="Manage the letters, example words, images and audio used by the child alphabet portal."
      permission="developer.content.read"
    >
      <AlphabetManager />
    </DeveloperPage>
  );
}
