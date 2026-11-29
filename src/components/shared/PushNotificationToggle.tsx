"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";

import { subscribeToPush, unsubscribeFromPush } from "@/lib/pwa/push";

export function PushNotificationToggle() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const supported = mounted
    ? "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
    : false;
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setEnabled(Boolean(subscription)))
      .catch(() => setEnabled(false));
  }, [supported]);

  if (!mounted) {
    return (
      <p className="text-xs text-foreground/45">
        Checking notification support…
      </p>
    );
  }

  if (!supported) {
    return (
      <p className="text-xs text-foreground/45">
        Push notifications are not supported by this browser.
      </p>
    );
  }

  async function toggle() {
    setBusy(true);
    setMessage(null);
    try {
      if (enabled) {
        const ok = await unsubscribeFromPush();
        if (ok) {
          setEnabled(false);
          setMessage("Notifications disabled.");
        } else {
          setMessage("Could not disable notifications. Try again.");
        }
      } else {
        if (Notification.permission === "default") {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") {
            setMessage("Notification permission was not granted.");
            return;
          }
        }
        if (Notification.permission !== "granted") {
          setMessage("Notifications are blocked in your browser settings.");
          return;
        }
        const ok = await subscribeToPush();
        if (ok) {
          setEnabled(true);
          setMessage("Notifications enabled.");
        } else {
          setMessage("Could not enable notifications. Check your connection.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-50"
      >
        {enabled ? <BellOff className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
        {busy ? "Working…" : enabled ? "Disable push notifications" : "Enable push notifications"}
      </button>
      {message && <p className="text-xs text-foreground/55">{message}</p>}
    </div>
  );
}
