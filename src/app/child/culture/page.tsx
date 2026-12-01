import type { Metadata } from "next";

import { GhanaianLanguageCulture } from "@/components/child/GhanaianLanguageCulture";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";

export const metadata: Metadata = {
  title: "Ghanaian Languages & Culture",
  description: "Practise greetings in Ghanaian languages and explore Adinkra ideas.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ChildCulturePage() {
  await requireChildPageUser();
  return <GhanaianLanguageCulture />;
}
