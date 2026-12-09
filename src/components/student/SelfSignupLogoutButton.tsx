"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

/** Signs out a Supabase self-signup student and returns to the login page. */
export function SelfSignupLogoutButton() {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post("/api/student/account/logout", {});
      if (!data.ok) {
        setError(data.error?.message ?? "Could not sign out. Please try again.");
        return;
      }
      router.push("/student/login");
      router.refresh();
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={!ready || busy}
        className="inline-flex min-h-11 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 px-6 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-50"
      >
        {busy ? "Signing out." : "Sign out"}
      </button>
    </div>
  );
}
