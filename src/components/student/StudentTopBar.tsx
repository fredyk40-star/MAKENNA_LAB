"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { LogOut, Sparkles, Star } from "lucide-react";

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
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050816]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <Link href="/student/dashboard" className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 to-cyan-400 shadow-lg shadow-emerald-500/25">
            <Image
              src="/Makenna Lab Learning Emblem-1.png"
              alt=""
              width={20}
              height={20}
              className="size-5"
            />
          </span>
          <span className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
            MAKENNA<span className="text-emerald-300">LAB</span>
            <span className="ml-2 hidden text-xs font-medium text-white/40 sm:inline">Student</span>
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {stats && (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1.5 text-xs font-semibold text-violet-100">
                <Sparkles className="size-3.5" aria-hidden /> Level {stats.level} · {stats.xpTotal} XP
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100">
                <Star className="size-3.5" aria-hidden /> {stats.stars}
              </span>
            </div>
          )}
          <Link
            href="/student/profile"
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-2.5 transition hover:bg-white/10 sm:pr-3"
          >
            <span className={`flex size-8 items-center justify-center rounded-full bg-linear-to-br text-base ring-2 ${look.gradient} ${look.ring}`}>
              {look.emoji}
            </span>
            <span className="hidden max-w-24 truncate text-xs font-semibold text-white sm:inline">
              {identity.firstName}
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out of student portal"
            title="Sign out"
            className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
