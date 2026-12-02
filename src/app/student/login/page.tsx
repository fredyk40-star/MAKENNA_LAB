import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { PwaSplash } from "@/components/pwa/PwaSplash";
import { StudentLoginForm } from "@/components/student/StudentLoginForm";

export const metadata: Metadata = {
  title: "Student sign in",
  description: "Sign in with the username and PIN your parent created for you.",
};

export default async function StudentLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; pwa?: string }>;
}) {
  const { next, pwa } = await searchParams;

  return (
    <PwaSplash enabled={pwa === "1"}>
      <AuthShell
        eyebrow="Student portal"
        title="Ready to learn?"
        description="Use the username and PIN your parent gave you. Your learning is saved as you go."
      >
        <StudentLoginForm next={next} />
      </AuthShell>
    </PwaSplash>
  );
}
