"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, CheckCircle2, Download, Smartphone, XCircle } from "lucide-react";

import {
  getPushConfigurationStatus,
  getPushPreferences,
  savePushPreferences,
  sendTestPushNotification,
  subscribeToPush,
  syncPushSubscription,
  unsubscribeFromPush,
  type PushConfigurationStatus,
  type PushEventOption,
} from "@/lib/pwa/push";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        ok ? "bg-emerald-400/10 text-emerald-600" : "bg-amber-400/10 text-amber-600"
      }`}
    >
      {ok ? <CheckCircle2 className="size-3.5" aria-hidden /> : <XCircle className="size-3.5" aria-hidden />}
      {label}
    </span>
  );
}

export function PushNotificationToggle() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const supported =
    mounted && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() =>
    typeof Notification === "undefined" ? "default" : Notification.permission,
  );
  const [standalone, setStandalone] = useState(isStandalone);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [status, setStatus] = useState<PushConfigurationStatus | null>(null);
  const [eventTypes, setEventTypes] = useState<PushEventOption[]>([]);
  const [preferences, setPreferences] = useState<Record<string, boolean>>({});
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [savingType, setSavingType] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!mounted || !supported) return;
    let cancelled = false;

    function loadState() {
      syncPushSubscription()
        .then((active) => {
          if (!cancelled) setEnabled(active);
        })
        .catch(() => {
          if (!cancelled) setEnabled(false);
        });

      setPrefsLoading(true);
      getPushPreferences()
        .then((data) => {
          if (cancelled || !data) return;
          setPreferences(data.preferences);
          setEventTypes(data.eventTypes);
        })
        .finally(() => {
          if (!cancelled) setPrefsLoading(false);
        });

      getPushConfigurationStatus()
        .then((next) => {
          if (!cancelled) setStatus(next);
        })
        .catch(() => undefined);
    }

    loadState();

    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferredInstall(event as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setDeferredInstall(null);
      setStandalone(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [mounted, supported]);

  async function install() {
    if (!deferredInstall) return;
    await deferredInstall.prompt();
    const choice = await deferredInstall.userChoice;
    setDeferredInstall(null);
    if (choice.outcome === "accepted") setStandalone(true);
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
          const result = await Notification.requestPermission();
          setPermission(result);
          if (result !== "granted") {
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

  async function togglePreference(eventType: string) {
    const next = !preferences[eventType];
    setSavingType(eventType);
    setMessage(null);
    try {
      const saved = await savePushPreferences({ [eventType]: next });
      if (saved) {
        setPreferences(saved.preferences);
      } else {
        setMessage("Could not save that preference. Try again.");
      }
    } finally {
      setSavingType(null);
    }
  }

  if (!mounted) {
    return <p className="text-xs text-foreground/45">Checking notification support…</p>;
  }

  if (!supported) {
    return (
      <div className="space-y-2">
        <StatusPill ok={false} label="Push not supported on this browser" />
        <p className="text-xs text-foreground/45">
          Install the app or use a supported browser (Chrome, Edge, or iOS 16.4+ added to the home screen) to
          enable push notifications.
        </p>
      </div>
    );
  }

  const serverReady = status?.ready ?? false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <StatusPill ok={supported} label="Push supported" />
        <StatusPill ok={standalone} label={standalone ? "App installed" : "Browser tab"} />
        <StatusPill ok={permission === "granted"} label={`Permission: ${permission}`} />
        <StatusPill ok={serverReady} label={serverReady ? "Server ready" : "Server not configured"} />
      </div>

      {!standalone && deferredInstall && (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-400/10 px-4 py-2 text-sm font-semibold text-sky-600 transition hover:bg-sky-400/20"
        >
          <Download className="size-4" aria-hidden /> Install app for background alerts
        </button>
      )}

      {!standalone && !deferredInstall && (
        <p className="flex items-start gap-2 text-xs text-foreground/45">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-sky-600" aria-hidden />
          On iOS, add MAKENNA LAB to your home screen first — Web Push only works for installed apps.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void toggle()}
          disabled={busy}
          className="inline-flex items-center gap-2 self-start rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-50"
        >
          {enabled ? <BellOff className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
          {busy ? "Working…" : enabled ? "Disable push notifications" : "Enable push notifications"}
        </button>
        {enabled && (
          <button
            type="button"
            onClick={() => void sendTest()}
            disabled={testing || busy}
            className="inline-flex items-center gap-2 self-start rounded-full border border-sky-400/25 bg-sky-400/10 px-4 py-2 text-xs font-semibold text-sky-600 transition hover:bg-sky-400/20 disabled:opacity-50"
          >
            {testing ? "Sending…" : "Send test notification"}
          </button>
        )}
      </div>

      {enabled && eventTypes.length > 0 && (
        <fieldset className="space-y-2 rounded-xl border border-card-border bg-foreground/5 p-4">
          <legend className="px-1 text-xs font-semibold uppercase tracking-widest text-foreground/40">
            Notify me about
          </legend>
          {prefsLoading ? (
            <p className="text-xs text-foreground/45">Loading preferences…</p>
          ) : (
            eventTypes.map((event) => (
              <label
                key={event.type}
                className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 transition hover:bg-foreground/5"
              >
                <input
                  type="checkbox"
                  checked={preferences[event.type] ?? true}
                  disabled={savingType === event.type}
                  onChange={() => void togglePreference(event.type)}
                  className="mt-0.5 size-4 accent-emerald-500"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground/80">{event.label}</span>
                  <span className="block text-xs text-foreground/45">{event.description}</span>
                </span>
              </label>
            ))
          )}
        </fieldset>
      )}

      {message && <p className="text-xs text-foreground/55">{message}</p>}
    </div>
  );
}
