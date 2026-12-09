"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, LogOut, ShieldCheck } from "lucide-react";

import { PortalShell } from "@/components/layout/PortalShell";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { PublicUser } from "@/lib/auth/dto";

export function TeacherShell({
  user,
  title,
  description,
  children,
}: {
  user: PublicUser;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();

  async function signOut() {
    await post("/api/teacher/logout", {});
    router.push("/teacher/login");
    router.refresh();
  }

  return (
    <PortalShell
      eyebrow="Classroom"
      title={title}
      description={description}
      icon={GraduationCap}
      stickyActions
      actions={
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-surface px-4 py-3 shadow-lg shadow-black/5">
          <p className="text-sm text-foreground/70">
            <span className="font-semibold text-foreground">{user.fullName ?? user.email}</span>
            <span className="ml-2 inline-flex items-center gap-1.5 text-xs text-emerald-600">
              <ShieldCheck className="size-3.5" aria-hidden /> Teacher account
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/teacher/dashboard" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              My classes
            </Link>
            <Link href="/teacher/lessons" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              Lessons
            </Link>
            <Link href="/teacher/quizzes" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              Quizzes
            </Link>
            <Link href="/teacher/quizzes/builder" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              Quiz builder
            </Link>
            <Link href="/teacher/games" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              Games
            </Link>
            <Link href="/teacher/analytics" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
              Analytics
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={!ready}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10 disabled:opacity-40"
            >
              <LogOut className="size-3.5" aria-hidden /> Sign out
            </button>
          </div>
        </div>
      }
    >
      {children}
    </PortalShell>
  );
}
