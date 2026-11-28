"use client";

import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { DeveloperUser } from "@/lib/developer/dto";

export function DeveloperAccountBar({ user }: { user: DeveloperUser }) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();

  async function logout() {
    const result = await post("/api/auth/logout", {});
    if (result.ok) {
      router.push("/developer/login");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xl">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{user.fullName ?? "Developer administrator"}</p>
        <p className="truncate text-xs text-white/50">{user.email}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
          <ShieldCheck className="size-3.5" aria-hidden />
          MFA verified
        </span>
        <button
          type="button"
          onClick={logout}
          disabled={!ready}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/70 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-40"
        >
          <LogOut className="size-3.5" aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  );
}

export function DeveloperCsrfNotice({ csrfError }: { csrfError: boolean }) {
  if (!csrfError) return null;
  return (
    <div className="mb-4">
      <Alert tone="error">Security token unavailable. Refresh the page and try again.</Alert>
    </div>
  );
}
