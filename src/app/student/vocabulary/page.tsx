import type { Metadata } from "next";

import { StudentShell } from "@/components/student/StudentShell";
import { VocabularyClient } from "@/components/student/VocabularyClient";
import { requireStudentPageUser } from "@/lib/student/page";
import { ensureDailyWordNotification, getWordOfDay, listVocabularyWords } from "@/services/vocabulary";

export const metadata: Metadata = { title: "Vocabulary" };
export const dynamic = "force-dynamic";

export default async function StudentVocabularyPage() {
  const identity = await requireStudentPageUser();
  const [vocab, wordOfDay] = await Promise.all([
    listVocabularyWords({ childId: identity.id, limit: 200 }),
    getWordOfDay(),
  ]);

  // Best-effort: create today's word-of-day notification and push.
  await ensureDailyWordNotification(identity.id).catch(() => undefined);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Word power"
      title="Vocabulary"
      description="Learn new words with meanings, examples, and pronunciation. Your word of the day is also sent as a notification."
      wide
    >
      <VocabularyClient
        initialWords={vocab.items}
        categories={vocab.categories}
        wordOfDay={wordOfDay}
        total={vocab.total}
      />
    </StudentShell>
  );
}
