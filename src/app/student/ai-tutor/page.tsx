import type { Metadata } from "next";

import { AiTutorClient } from "@/components/student/AiTutorClient";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentAiTutorData } from "@/services/student";
import type { StudentAiTutorData } from "@/lib/student/dto";

export const metadata: Metadata = { title: "AI Tutor" };
export const dynamic = "force-dynamic";

export default async function StudentAiTutorPage() {
  const identity = await requireStudentPageUser();
  const data: StudentAiTutorData = identity.permissions.aiTutorEnabled
    ? await getStudentAiTutorData(identity.id)
    : { identity, available: false, modelName: null, conversation: null };

  return (
    <StudentShell
      identity={identity}
      eyebrow="Always curious"
      title="AI Tutor"
      description="Ask questions at your own pace. Your tutor uses your learning level and never guesses your progress."
    >
      <AiTutorClient data={data} />
    </StudentShell>
  );
}
