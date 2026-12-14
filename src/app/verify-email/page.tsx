import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { VerifyEmailClient } from "@/components/auth/VerifyEmailClient";

export const metadata: Metadata = {
  title: "Verify your email",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell
      eyebrow="One last step"
      title="Verify your email"
      description="Verification activates your parent account and unlocks child learning profiles."
      wide
      variant="liquid"
    >
      <VerifyEmailClient token={token ?? null} />
    </AuthShell>
  );
}
