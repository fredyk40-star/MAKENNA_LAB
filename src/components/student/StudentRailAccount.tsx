"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";

import { useRailCollapsed } from "@/components/layout/PortalSidebar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { clearPendingSubmissions } from "@/lib/pwa/offline-queue";
import { avatarLook } from "@/lib/parent/format";

/**
 * Account block pinned to the bottom of the student sidebar rail: avatar,
 * name, class and sign-out. Mirrors the sign-out flow in `StudentTopBar`
 * (revoke the session, flush queued offline submissions, return to login).
 */
export function StudentRailAccount({
  firstName,
  schoolClass,
  avatarId,
}: {
  firstName: string;
  schoolClass: string;
  avatarId: string;
}) {
  const router = useRouter();
  const collapsed = useRailCollapsed();
  const { post } = useAuthFetch();
  const [busy, setBusy] = useState(false);
  const look = avatarLook(avatarId);

  async function handleLogout() {
    setBusy(true);
    try {
      await post("/api/student/logout", {});
      await clearPendingSubmissions();
      router.push("/student/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-foreground/10 pt-3">
      <Link
        href="/student/profile"
        aria-label={collapsed ? `${firstName} profile` : undefined}
        title={collapsed ? "My profile" : undefined}
        className={`flex items-center gap-2.5 rounded-xl py-1.5 transition hover:bg-foreground/5 ${
          collapsed ? "justify-center px-0" : "px-1"
        }`}
      >
        <span
          aria-hidden
          className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-base ring-2 ${look.gradient} ${look.ring}`}
        >
          {look.emoji}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground">{firstName}</span>
            {schoolClass ? (
              <span className="block truncate text-[11px] text-foreground/50">{schoolClass}</span>
            ) : null}
          </span>
        )}
        {!collapsed && <UserRound className="size-4 shrink-0 text-foreground/40" aria-hidden />}
      </Link>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        aria-label="Sign out of student portal"
        title={collapsed ? "Sign out" : undefined}
        className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-foreground/15 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10 hover:text-foreground disabled:opacity-50 ${
          collapsed ? "px-0 py-2" : "px-3 py-2"
        }`}
      >
        <LogOut className="size-3.5" aria-hidden /> {!collapsed && (busy ? "Signing out…" : "Sign out")}
      </button>
    </div>
  );
}
