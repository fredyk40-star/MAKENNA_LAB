import type { Metadata } from "next";

import { ResourceManager } from "@/components/developer/ResourceManager";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { requireTeacherPageUser } from "@/lib/teacher/context";

export const metadata: Metadata = { title: "Games | Teacher" };
export const dynamic = "force-dynamic";

export default async function TeacherGamesPage() {
  const user = await requireTeacherPageUser();
  const config = { ...resourceConfigs.games, api: "/api/teacher/content/games" };
  return (
    <TeacherShell
      user={user}
      title="Games"
      description="Create and manage learning games for your students."
    >
      <ResourceManager config={config} />
    </TeacherShell>
  );
}
