"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";

import { sendTestPushNotification, subscribeToPush, unsubscribeFromPush } from "@/lib/pwa/push";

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
  const [testing, setTesting] = useState(false);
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

  async function sendTest() {
    setTesting(true);
    setMessage(null);
    try {
      const result = await sendTestPushNotification();
      if (result.ok) {
        setMessage("Test notification sent. Check your device.");
      } else {
        setMessage(
          typeof result.data.error?.message === "string"
            ? result.data.error.message
            : "Could not send the test notification.",
        );
      }
    } finally {
      setTesting(false);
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
      {enabled && (
        <button
          type="button"
          onClick={() => void sendTest()}
          disabled={testing || busy}
          className="inline-flex items-center gap-2 self-start rounded-full border border-sky-400/25 bg-sky-400/10 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-400/20 disabled:opacity-50"
        >
          {testing ? "Sending…" : "Send test notification"}
        </button>
      )}
      {message && <p className="text-xs text-foreground/55">{message}</p>}
    </div>
  );
}
