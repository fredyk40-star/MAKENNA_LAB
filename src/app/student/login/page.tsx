import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/AuthShell";
import { PwaSplash } from "@/components/pwa/PwaSplash";
import { StudentLoginForm } from "@/components/student/StudentLoginForm";
import { getVerifiedParentUser } from "@/lib/parent/context";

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

  // Defense in depth: the proxy only checks cookie presence. Re-validate the
  // session and parent role here so a stale or developer session cannot open
  // the student sign-in form.
  const parent = await getVerifiedParentUser();
  if (!parent) {
    const safeNext =
      typeof next === "string" && next.startsWith("/student/") && !next.startsWith("//")
        ? next
        : null;
    const studentTarget = safeNext
      ? `/student/login?next=${encodeURIComponent(safeNext)}`
      : "/student/login";
    const target = new URL("/login", "http://localhost");
    target.searchParams.set("next", studentTarget);
    if (pwa === "1") target.searchParams.set("pwa", "1");
    redirect(`${target.pathname}${target.search}`);
  }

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
