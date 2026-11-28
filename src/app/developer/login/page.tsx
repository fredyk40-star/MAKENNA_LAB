import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { DeveloperLoginForm } from "@/components/developer/DeveloperLoginForm";

export const metadata: Metadata = {
  title: "Developer sign in | MAKENNA LAB",
  description: "Secure super administrator sign-in with multi-factor authentication.",
};

export const dynamic = "force-dynamic";

export default async function DeveloperLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      eyebrow="Developer access"
      title="Super admin sign in"
      description="Developer access is restricted to verified super administrators and requires an authenticator code."
    >
      <DeveloperLoginForm next={next} />
    </AuthShell>
  );
}
