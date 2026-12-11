"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, Sparkles, Star } from "lucide-react";

import { BrandLogo } from "@/components/shared/BrandLogo";
import { StudentSoundToggle } from "@/components/student/StudentSoundToggle";
import { StudentSupportChat } from "@/components/student/StudentSupportChatWidget";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { clearPendingSubmissions } from "@/lib/pwa/offline-queue";
import { avatarLook } from "@/lib/parent/format";
import type { StudentIdentity } from "@/lib/student/dto";

export function StudentTopBar({
  identity,
  stats,
}: {
  identity: StudentIdentity;
  stats?: { level: number; xpTotal: number; stars: number } | null;
}) {
  const router = useRouter();
  const { post } = useAuthFetch();
  const look = avatarLook(identity.avatarId);

  async function handleLogout() {
    await post("/api/student/logout", {});
    await clearPendingSubmissions();
    router.push("/student/login");
    router.refresh();
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-foreground/10 bg-background/85 pt-[var(--makenna-safe-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <Link href="/student/dashboard" data-student-sound="tap" className="flex min-w-0 items-center gap-2.5 transition hover:opacity-90 active:scale-95">
          <BrandLogo size={36} showWordmark={false} priority />
          <span className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
            MAKENNA<span className="text-emerald-600">LAB</span>
            <span className="ml-2 hidden text-xs font-medium text-foreground/40 sm:inline">Student</span>
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {stats && (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:scale-105">
                <Sparkles className="size-3.5 student-twinkle" aria-hidden /> Level {stats.level} · {stats.xpTotal} XP
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-600 transition hover:scale-105">
                <Star className="size-3.5 animate-pulse" aria-hidden /> {stats.stars}
              </span>
            </div>
          )}
          <StudentSoundToggle />
          <StudentSupportChat studentName={identity.firstName} />
          <Link
            href="/student/profile"
            data-student-sound="tap"
            className="flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/5 py-1 pl-1 pr-2.5 transition hover:bg-foreground/10 active:scale-95 sm:pr-3"
          >
            <span className={`flex size-8 items-center justify-center rounded-full bg-linear-to-br text-base ring-2 ${look.gradient} ${look.ring}`}>
              {look.emoji}
            </span>
            <span className="hidden max-w-24 truncate text-xs font-semibold text-foreground sm:inline">
              {identity.firstName}
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out of student portal"
            title="Sign out"
            className="inline-flex size-9 items-center justify-center rounded-full border border-foreground/15 text-foreground/70 transition hover:bg-foreground/10 hover:text-foreground active:scale-90"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
