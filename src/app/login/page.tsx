import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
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
      <AuthShell
        eyebrow="Welcome back"
        title="Sign in to MAKENNA LAB"
        description="Continue your child's learning journey from where you left off."
      >
        <LoginForm next={next} />
      </AuthShell>
    </PwaSplash>
  );
}
