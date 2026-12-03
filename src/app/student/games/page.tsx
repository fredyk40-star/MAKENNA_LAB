import type { Metadata } from "next";

import { GamesClient } from "@/components/student/GamesClient";
import { KidSafeAppsCard } from "@/components/student/KidSafeAppsCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getKidsApps } from "@/lib/webview/kids-apps";
import { getStudentGames } from "@/services/student";

export const metadata: Metadata = { title: "Learning games" };
export const dynamic = "force-dynamic";

export default async function StudentGamesPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string }>;
}) {
  const identity = await requireStudentPageUser();
  const { game: recommendedGameId } = await searchParams;
  const [games, kidsApps] = await Promise.all([
    identity.permissions.gamesEnabled ? getStudentGames(identity.id) : Promise.resolve([]),
    getKidsApps(),
  ]);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Play and learn"
      title="Learning games"
      description="Play games chosen for your age group. Your score and XP are saved as you play."
    >
      <GamesClient games={games} ageGroup={identity.ageGroup} recommendedGameId={recommendedGameId} />
      <KidSafeAppsCard apps={kidsApps} />
    </StudentShell>
  );
}
