import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { MfaVerifyForm } from "@/components/developer/MfaVerifyForm";

export const metadata: Metadata = {
  title: "Verify MFA | MAKENNA LAB",
  description: "Confirm your authenticator code to finish secure developer sign-in.",
};

export const dynamic = "force-dynamic";

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      eyebrow="Multi-factor authentication"
      title="One more step"
      description="Enter a fresh code from your authenticator app. A privileged session is only created after this check succeeds."
    >
      <MfaVerifyForm next={next} />
    </AuthShell>
  );
}
