"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, LogOut, ShieldCheck } from "lucide-react";

import { Navbar } from "@/components/shared/Navbar";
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
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar mode="portal" />
      <main className="relative flex flex-1 flex-col items-center px-5 pb-24 pt-28 sm:px-8 sm:pt-32">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[130px]" />
        <section className="relative w-full max-w-6xl">
          <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              <GraduationCap className="size-3.5" aria-hidden /> Classroom
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/60">{description}</p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-black/20 px-4 py-3">
              <p className="text-sm text-foreground/70">
                <span className="font-semibold text-foreground">{user.fullName ?? user.email}</span>
                <span className="ml-2 inline-flex items-center gap-1.5 text-xs text-emerald-200">
                  <ShieldCheck className="size-3.5" aria-hidden /> Teacher account
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Link href="/teacher/dashboard" className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10">
                  My classes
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
          </div>
          <div className="mt-6 space-y-6">{children}</div>
        </section>
      </main>
    </div>
  );
}
