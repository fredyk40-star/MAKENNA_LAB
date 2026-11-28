import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your MAKENNA LAB parent account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to MAKENNA LAB"
      description="Continue your child's learning journey from where you left off."
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
