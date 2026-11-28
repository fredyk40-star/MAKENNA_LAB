import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { AdminSetupForm } from "@/components/developer/AdminSetupForm";

export const metadata: Metadata = {
  title: "Administrator setup | MAKENNA LAB",
  description: "One-time password and authenticator setup for the developer super administrator.",
};

export const dynamic = "force-dynamic";

export default async function AdminSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell
      eyebrow="First-time setup"
      title="Secure your developer account"
      description="Set a password and enrol an authenticator app. The setup link works once; store the generated recovery codes safely."
    >
      {token ? (
        <AdminSetupForm setupToken={token} />
      ) : (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          This page needs the one-time link from your administrator setup email. If it expired, ask the
          platform owner to send a new invitation.
        </p>
      )}
    </AuthShell>
  );
}
