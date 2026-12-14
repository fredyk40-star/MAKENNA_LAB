"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Gift, Share2, Users } from "lucide-react";

import { isValidReferralPhone } from "@/lib/student/referrals";

type ReferralStatus = {
  code: string;
  invitePath: string;
  enabled: boolean;
  qualifiedCount: number;
  goal: number;
  remaining: number;
  eligibleForReward: boolean;
  reward: null | { status: "pending" | "sent" | "cancelled"; phoneNumber: string; claimedAt: string };
};

function localDateStamp(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function rewardDismissalKey(code: string): string {
  return `makenna:student-invite-claim-dismissed:${code}`;
}

export function StudentInviteCard() {
  const [status, setStatus] = useState<ReferralStatus | null>(null);
  // Read the origin lazily: the invite link is only rendered once the
  // referral status has loaded, so this cannot cause a hydration mismatch.
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/student/referrals", { cache: "no-store" });
        const json = (await res.json()) as { ok?: boolean; referral?: ReferralStatus };
        if (!active) return;
        if (res.ok && json.ok && json.referral) {
          setStatus(json.referral);
          let dismissedToday = false;
          try {
            dismissedToday =
              window.localStorage.getItem(rewardDismissalKey(json.referral.code)) === localDateStamp();
          } catch (storageError) {
            console.warn("[student-referrals] Could not read reward dialog dismissal", storageError);
          }
          if (
            json.referral.enabled &&
            json.referral.eligibleForReward &&
            !json.referral.reward &&
            !dismissedToday
          ) {
            setClaimOpen(true);
          }
        }
      } catch {
        // Non-blocking: dashboard still works without referrals.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const inviteUrl = useMemo(() => {
    if (!status) return "";
    return origin ? `${origin}${status.invitePath}` : status.invitePath;
  }, [origin, status]);

  const progressPct = status
    ? Math.min(100, Math.round((status.qualifiedCount / Math.max(1, status.goal)) * 100))
    : 0;

  /** Returns true only when the link really reached the clipboard. */
  async function copyLink(): Promise<boolean> {
    if (!inviteUrl) return false;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setError(null);
      setTimeout(() => setCopied(false), 1800);
      return true;
    } catch {
      setError("Could not copy automatically. Press and hold the link above to copy it.");
      return false;
    }
  }

  async function shareLink() {
    if (!inviteUrl || !status) return;
    // The URL is passed separately so share targets do not render it twice.
    const text = "Learn with me on MAKENNA LAB! Create your free student account.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on MAKENNA LAB", text, url: inviteUrl });
        return;
      } catch (shareError) {
        // Cancelling the share sheet is not a failure; do not copy behind their back.
        if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      }
    }
    if (await copyLink()) {
      setNotice("Link copied. Share it with your friends!");
    }
  }

  async function submitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!status || claiming) return;
    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      // The CSRF cookie is HttpOnly, so always fetch a fresh token from the API.
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      const csrfData = csrfResponse.ok
        ? ((await csrfResponse.json()) as { csrfToken?: string })
        : null;
      const csrf = csrfData?.csrfToken;
      if (!csrf) {
        setError("Could not start a secure session. Refresh the page and try again.");
        return;
      }

      const res = await fetch("/api/student/referrals", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
        },
        body: JSON.stringify({ phoneNumber: phone }),
      });
      const json = (await res.json()) as { ok?: boolean; referral?: ReferralStatus; error?: { message?: string } };
      if (!res.ok || !json.ok || !json.referral) {
        setError(json.error?.message ?? "Could not submit your number. Please try again.");
        return;
      }
      setStatus(json.referral);
      setClaimOpen(false);
      setNotice("Your number was saved. Your airtime reward is pending review.");
    } catch {
      setError("Could not submit your number. Please try again.");
    } finally {
      setClaiming(false);
    }
  }

  function dismissClaimForToday() {
    if (status) {
      try {
        window.localStorage.setItem(rewardDismissalKey(status.code), localDateStamp());
      } catch (storageError) {
        console.warn("[student-referrals] Could not save reward dialog dismissal", storageError);
      }
    }
    setClaimOpen(false);
  }

  return (
    <>
      <div className="rounded-2xl border border-foreground/10 bg-card p-5 text-foreground">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300">
              <Gift className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">Invite friends, get airtime</p>
              <p className="text-xs text-foreground/60">Invite friends who verify their accounts and get an airtime reward.</p>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-foreground/60">Loading your invite link...</p>
        ) : status?.enabled ? (
          <>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-foreground/65">
                <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden />Verified invites</span>
                <span className="font-semibold text-foreground">{status.qualifiedCount} / {status.goal}</span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-cyan-500 transition-all" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="mt-2 text-xs text-foreground/60">
                {status.reward
                  ? status.reward.status === "sent"
                    ? "Airtime reward sent. Enjoy!"
                    : status.reward.status === "cancelled"
                      ? "Your reward was cancelled. Contact support if you think this is a mistake."
                      : "Reward claimed - your airtime is being processed."
                  : status.eligibleForReward
                    ? `You reached ${status.goal} verified invites! Claim your airtime reward.`
                    : `${status.remaining} more verified friend${status.remaining === 1 ? "" : "s"} to go.`}
              </p>
            </div>

            <div className="mt-4 min-w-0 rounded-xl border border-foreground/10 bg-foreground/[0.04] p-3">
              <p className="text-[11px] font-medium uppercase tracking-wide text-foreground/50">Your invite link</p>
              <div className="mt-1 flex min-w-0 items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-xs text-foreground/80" title={inviteUrl || status.invitePath}>
                  {inviteUrl || status.invitePath}
                </p>
                <button
                  type="button"
                  onClick={copyLink}
                  aria-label={copied ? "Invite link copied" : "Copy invite link"}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-foreground/15 bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-foreground/5 active:scale-95"
                >
                  {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={shareLink} className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark">
                <Share2 className="size-3.5" aria-hidden />
                Share invite
              </button>
              {status.eligibleForReward && !status.reward && (
                <button type="button" onClick={() => setClaimOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 transition hover:bg-amber-500/15">
                  <Gift className="size-3.5" aria-hidden />
                  Claim airtime
                </button>
              )}
            </div>

            {status.reward && (
              <p className="mt-3 text-xs text-foreground/60">Reward phone number: <span className="font-medium text-foreground/80">{status.reward.phoneNumber}</span></p>
            )}
            {notice && <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>}
            {error && !claimOpen && <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
          </>
        ) : (
          <p className="mt-4 text-sm text-foreground/60">
            Invite links are not available right now. Please check back soon.
          </p>
        )}

        <p className="mt-4 text-[11px] text-foreground/50">
          Only friends who create an account with your link and verify their email count. Each student can earn one airtime reward.
        </p>
      </div>

      {claimOpen && status?.enabled && !status.reward && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Claim airtime reward">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md touch-pan-y overflow-y-auto overscroll-contain rounded-2xl border border-foreground/10 bg-card p-6 text-foreground shadow-xl">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Gift className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-base font-bold text-foreground">You earned an airtime reward!</p>
                <p className="text-sm text-foreground/60">
                  {status.qualifiedCount} friend{status.qualifiedCount === 1 ? "" : "s"} verified their account{status.qualifiedCount === 1 ? "" : "s"} using your invite link.
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm text-foreground/70">
              Enter <span className="font-semibold">your</span> phone number (or a parent/guardian&apos;s number) so we can send your airtime.
              We only use this number to send your reward.
            </p>

            <form className="mt-4 space-y-3" onSubmit={submitClaim}>
              <label className="block">
                <span className="text-xs font-medium text-foreground/70">Phone number</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="e.g. 0241234567 or +233241234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-foreground/15 bg-background px-3 py-2.5 text-sm text-foreground outline-none ring-brand/30 focus:ring-2"
                  required
                  maxLength={20}
                />
                {phone.trim().length > 0 && !isValidReferralPhone(phone) && (
                  <span className="mt-1 block text-[11px] text-foreground/50">
                    Use a number like 0241234567 or +233241234567.
                  </span>
                )}
              </label>
              {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="submit" disabled={claiming || !isValidReferralPhone(phone)} className="inline-flex items-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60">
                  {claiming ? "Saving..." : "Claim my airtime"}
                </button>
                <button type="button" onClick={dismissClaimForToday} className="inline-flex items-center rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-foreground/5">
                  Not now
                </button>
              </div>
              <p className="text-[11px] text-foreground/50">By submitting, you confirm this number can receive airtime. We&apos;ll only use it for this reward.</p>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
