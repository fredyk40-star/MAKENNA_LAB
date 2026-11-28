import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { StudentManager } from "@/components/developer/StudentManager";

export const metadata: Metadata = { title: "Students | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperStudentsPage() {
  return (
    <DeveloperPage
      eyebrow="Student administration"
      title="Students"
      description="Inspect student profiles and progress, and pause access when required."
    >
      <StudentManager />
    </DeveloperPage>
  );
}
