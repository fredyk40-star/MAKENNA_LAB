"use client";

import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { DAILY_LEARNING_CACHE_KEY } from "@/lib/daily-learning";
import { clearCachedChildPages } from "@/lib/pwa/child-cache";

export function ChildLogoutButton() {
  const { post, ready } = useAuthFetch();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  async function handleLogout() {
    if (!ready || busy) return;
    if (!confirming) {
      setConfirming(true);
      setError("");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await post("/api/student/logout", {});
      if (!result.ok) {
        setError(result.error?.message ?? "Could not sign out. Please try again.");
        setConfirming(false);
        return;
      }

      try {
        localStorage.removeItem(DAILY_LEARNING_CACHE_KEY);
      } catch {
        // The next learner receives a fresh assignment from the server.
      }
      await clearCachedChildPages();

      // Full navigation instead of a soft route change: the child shell is
      // shared across /child/* routes, so cached layout and header state would
      // otherwise survive sign-out and echo the signed-in chrome on login.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/child/login");
    } catch {
      setError("Could not sign out. Check your connection and try again.");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={!ready || busy}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          confirming
            ? "border-rose-400 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
            : "border-foreground/20 text-foreground/80 hover:bg-foreground/10"
        }`}
      >
        <LogOut className="size-4" aria-hidden />
        {busy ? "Signing out…" : confirming ? "Tap again to sign out" : "Sign out"}
      </button>
      {error && (
        <p className="text-right text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
