import type { Metadata } from "next";

import { LoginPageContent } from "@/components/auth/LoginPageContent";
import { PwaSplash } from "@/components/pwa/PwaSplash";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your MAKENNA LAB parent account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; pwa?: string }>;
}) {
  const { next, pwa } = await searchParams;

  return (
    <PwaSplash enabled={pwa === "1"}>
      <LoginPageContent next={next} />
    </PwaSplash>
  );
}
