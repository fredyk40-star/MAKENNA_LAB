import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { ChildLoginForm } from "@/components/child/ChildLoginForm";

export const metadata: Metadata = {
  title: "Child Login – ABC Learning World",
  description: "Enter your Child ID and PIN to access the alphabet learning portal",
};

type Props = {
  searchParams: Promise<{ error?: string }>;
};

export default async function ChildLoginPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <AuthShell
      eyebrow="Child portal"
      title="Welcome back, learner"
      description="Enter the 6 digits from your Child ID and your 8-digit PIN to jump back into ABC Learning World."
      variant="liquid"
    >
      <ChildLoginForm
        initialError={error === "session" ? "Your session ended. Please sign in again." : null}
      />
    </AuthShell>
  );
}
