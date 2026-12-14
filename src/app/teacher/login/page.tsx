import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { TeacherLoginForm } from "@/components/teacher/TeacherLoginForm";

export const metadata: Metadata = {
  title: "Teacher sign in | MAKENNA LAB",
  description: "Sign in to view your linked classes and set lessons.",
};

export const dynamic = "force-dynamic";

export default function TeacherLoginPage() {
  return (
    <AuthShell
      eyebrow="Teacher access"
      title="Classroom sign in"
      description="Teacher accounts are created by a MAKENNA LAB administrator and linked to specific school classes."
      variant="liquid"
    >
      <TeacherLoginForm />
    </AuthShell>
  );
}
