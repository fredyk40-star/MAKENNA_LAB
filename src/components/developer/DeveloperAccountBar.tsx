"use client";

import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperNotesButton } from "@/components/developer/DeveloperNotesButton";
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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3 backdrop-blur-xl">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{user.fullName ?? "Developer administrator"}</p>
        <p className="truncate text-xs text-foreground/50">{user.email}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
          <ShieldCheck className="size-3.5" aria-hidden />
          MFA verified
        </span>
        <DeveloperNotesButton />
        <button
          type="button"
          onClick={logout}
          disabled={!ready}
          className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs font-medium text-foreground/70 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-40"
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
