import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { PwaSplash } from "@/components/pwa/PwaSplash";
import { StudentLoginForm } from "@/components/student/StudentLoginForm";

export const metadata: Metadata = {
  title: "Student sign in",
  description: "Sign in with your username and PIN, or create your own student account.",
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
        description="Use your username and PIN. Parent-created and self-created student accounts both sign in here."
        variant="liquid"
      >
        <StudentLoginForm next={next} />
      </AuthShell>
    </PwaSplash>
  );
}
