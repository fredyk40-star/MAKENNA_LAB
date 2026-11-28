import type { Metadata } from "next";

import { AiTutorClient } from "@/components/student/AiTutorClient";
import { StudentShell } from "@/components/student/StudentShell";
import { TUTOR_QUICK_ACTIONS, tutorAgeBand } from "@/lib/ai/tutor-persona";
import type { StudentAiTutorData } from "@/lib/student/dto";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentAiTutorData } from "@/services/ai-tutor";

export const metadata: Metadata = { title: "Makenna AI" };
export const dynamic = "force-dynamic";

export default async function StudentAiTutorPage() {
  const identity = await requireStudentPageUser();
  const data: StudentAiTutorData = identity.permissions.aiTutorEnabled
    ? await getStudentAiTutorData(identity.id)
    : {
        identity,
        available: false,
        modelName: null,
        conversation: null,
        tutorName: "Makenna AI",
        ageBand: tutorAgeBand(identity.ageYears),
        quickActions: TUTOR_QUICK_ACTIONS,
        retentionDays: 30,
        moderationEnabled: false,
      };

  return (
    <StudentShell
      identity={identity}
      eyebrow="Always curious"
      title="Makenna AI"
      description="Makenna AI answers typed questions using your approved lessons."
    >
      <AiTutorClient data={data} />
    </StudentShell>
  );
}
