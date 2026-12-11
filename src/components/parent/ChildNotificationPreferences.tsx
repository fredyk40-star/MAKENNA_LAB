"use client";

import { useEffect, useState } from "react";
import { BellRing, Lock, Unlock } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import {
  getPushPreferences,
  savePushPreferences,
  type PushEventOption,
  type PushPreferences,
} from "@/lib/pwa/push";

/**
 * Parent-facing control for a child's notification categories.
 *
 * Parents can pin categories ("locked"), in which case the child's own
 * preferences API silently ignores their changes. Unlocking hands control back
 * to the child without altering the current on/off values.
 */
export function ChildNotificationPreferences({
  childId,
  childName,
}: {
  childId: string;
  childName: string;
}) {
  const [preferences, setPreferences] = useState<Record<string, boolean>>({});
  const [locked, setLocked] = useState(false);
  const [eventTypes, setEventTypes] = useState<PushEventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPushPreferences(childId)
      .then((data) => {
        if (cancelled || !data) return;
        setPreferences(data.preferences);
        setEventTypes(data.eventTypes);
        setLocked(Object.values(data.locked).some(Boolean));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [childId]);

  async function persist(
    next: Record<string, boolean>,
    options: { lock?: boolean; key: string },
  ): Promise<PushPreferences | null> {
    setSaving(options.key);
    setMessage(null);
    try {
      const saved = await savePushPreferences(next, { childId, lock: options.lock });
      if (!saved) {
        setMessage("Could not save that preference. Try again.");
        return null;
      }
      setPreferences(saved.preferences);
      if (typeof options.lock === "boolean") setLocked(options.lock);
      return saved;
    } finally {
      setSaving(null);
    }
  }

  async function toggle(type: string) {
    const saved = await persist({ [type]: !preferences[type] }, { key: type, lock: locked });
    if (saved) setMessage("Notification preference saved.");
  }

  async function toggleLock() {
    const next = !locked;
    const saved = await persist(preferences, { key: "__lock", lock: next });
    if (saved) {
      setMessage(
        next
          ? `Preferences locked. ${childName} cannot change them.`
          : `Preferences unlocked. ${childName} can manage their own alerts.`,
      );
    }
  }

  return (
    <ParentCard
      title="Notifications"
      description={`Choose which alerts ${childName} receives and whether they can change them.`}
      icon={BellRing}
      tone="emerald"
      collapsible
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading notification preferences…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-card-border bg-foreground/5 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                {locked ? `${childName} cannot change these` : `${childName} can manage these`}
              </p>
              <p className="text-xs text-muted-foreground">
                {locked
                  ? "You are controlling every category below."
                  : "Your changes are suggestions the child can still override."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void toggleLock()}
              disabled={saving !== null}
              className="inline-flex items-center gap-2 rounded-full border border-card-border bg-foreground/5 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-foreground/10 disabled:opacity-50"
            >
              {locked ? <Lock className="size-3.5" aria-hidden /> : <Unlock className="size-3.5" aria-hidden />}
              {saving === "__lock" ? "Saving…" : locked ? "Unlock for child" : "Lock for parent control"}
            </button>
          </div>

          <fieldset className="space-y-2">
            <legend className="px-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Notify {childName} about
            </legend>
            {eventTypes.map((event) => (
              <label
                key={event.type}
                className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 transition hover:bg-foreground/5"
              >
                <input
                  type="checkbox"
                  checked={preferences[event.type] ?? true}
                  disabled={saving !== null}
                  onChange={() => void toggle(event.type)}
                  className="mt-0.5 size-4 accent-emerald-500"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">{event.label}</span>
                  <span className="block text-xs text-muted-foreground">{event.description}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {message && <p className="text-xs text-muted-foreground">{message}</p>}
        </div>
      )}
    </ParentCard>
  );
}
