import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { MfaVerifyForm } from "@/components/developer/MfaVerifyForm";

export const metadata: Metadata = {
  title: "Verify developer sign-in | MAKENNA LAB",
  description: "Confirm your authenticator code to access the developer workspace.",
};

export const dynamic = "force-dynamic";

export default async function DeveloperMfaPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      eyebrow="Multi-factor authentication"
      title="One more step"
      description="Enter a fresh code from your authenticator app. Developer access is only created after this check succeeds."
    >
      <MfaVerifyForm next={next} />
    </AuthShell>
  );
}
