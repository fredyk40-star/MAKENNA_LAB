"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, MailCheck, ShieldAlert } from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { PublicUser } from "@/lib/auth/dto";

export function ParentAccountBar({ user }: { user: PublicUser }) {
  const router = useRouter();
  const { post } = useAuthFetch();
  const displayName = user.fullName?.trim().split(/\s+/)[0] ?? "Parent";

  async function handleLogout() {
    await post("/api/auth/logout", {});
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
          Welcome back
        </p>
        <p className="mt-1 text-lg font-semibold text-foreground">{displayName}</p>
        <p className="mt-0.5 text-sm text-foreground/55">{user.email}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {user.emailVerified ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600">
            <MailCheck className="size-3.5" aria-hidden /> Verified parent
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-600">
            <ShieldAlert className="size-3.5" aria-hidden /> Verify your email
          </span>
        )}
        <Link
          href="/child/login"
          className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-400/20"
        >
          Child sign in
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-full border border-foreground/20 px-4 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );
}
