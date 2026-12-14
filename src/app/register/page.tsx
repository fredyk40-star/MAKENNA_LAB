import type { Metadata } from "next";

import { AuthModeToggle } from "@/components/auth/AuthModeToggle";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Create parent account",
  description: "Create a secure parent account for MAKENNA LAB.",
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your parent account"
      description="One secure account for the whole family. Verify your email to unlock child learning profiles."
      variant="liquid"
      formSide="left"
      headerSlot={<AuthModeToggle />}
    >
      <RegisterForm />
    </AuthShell>
  );
}
