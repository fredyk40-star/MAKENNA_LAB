import type { Metadata } from "next";

import { GamesClient } from "@/components/student/GamesClient";
import { KidSafeAppsCard } from "@/components/student/KidSafeAppsCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getKidsApps } from "@/lib/webview/kids-apps";
import { getStudentGamesCatalog } from "@/services/student";

export const metadata: Metadata = { title: "Learning games" };
export const dynamic = "force-dynamic";

type SearchParams = {
  game?: string;
  q?: string;
  type?: string;
  page?: string;
  scope?: string;
};

export default async function StudentGamesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const identity = await requireStudentPageUser();
  const params = await searchParams;
  const recommendedGameId = typeof params.game === "string" ? params.game : undefined;
  const q = typeof params.q === "string" ? params.q : "";
  const type = typeof params.type === "string" ? params.type : "";
  const page = Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1;
  const curatedOnly = params.scope !== "all";

  const [catalog, kidsApps] = await Promise.all([
    identity.permissions.gamesEnabled
      ? getStudentGamesCatalog(identity.id, { q, type, page, pageSize: 24, curatedOnly })
      : Promise.resolve({
          items: [],
          total: 0,
          page: 1,
          pageSize: 24,
          totalPages: 1,
          types: [],
          query: q,
          type,
          curatedOnly,
        }),
    getKidsApps(),
  ]);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Play and learn"
      title="Learning games"
      description="Play games chosen for your age group. Your score and XP are saved as you play."
    >
      <GamesClient
        key={`${catalog.query}|${catalog.type}|${catalog.page}|${catalog.curatedOnly ? "curated" : "all"}`}
        catalog={catalog}
        ageGroup={identity.ageGroup}
        recommendedGameId={recommendedGameId}
      />
      <KidSafeAppsCard apps={kidsApps} />
    </StudentShell>
  );
}
