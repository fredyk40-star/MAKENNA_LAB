"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Ear, EarOff, Volume2, VolumeX } from "lucide-react";

import { ChildNotificationsBell } from "@/components/child/ChildNotificationsBell";
import {
  isChildSfxMuted,
  playChildFeedback,
  setChildSfxMuted,
  subscribeChildSfx,
} from "@/lib/child-feedback";
import { avatarLook } from "@/lib/parent/format";
import { stopSpeaking } from "@/lib/speech/engine";
import {
  getServerSpeechPreferencesSnapshot,
  getSpeechPreferencesSnapshot,
  saveSpeechPreferences,
  subscribeSpeechPreferences,
} from "@/lib/speech/preferences";
import { cn } from "@/lib/utils";

const WORLDS = [
  { href: "/child/abc-learning", label: "ABC", icon: "🔤" },
  { href: "/child/123-numbers", label: "123", icon: "🔢" },
  { href: "/child/culture", label: "Culture", icon: "🇬🇭" },
  { href: "/child/discovery", label: "Science", icon: "🌍" },
];

type Props = {
  avatarId?: string;
  firstName?: string;
};

const getMutedServerSnapshot = () => false;

export function ChildWorldSwitcher({ avatarId, firstName }: Props) {
  const pathname = usePathname();
  const muted = useSyncExternalStore(subscribeChildSfx, isChildSfxMuted, getMutedServerSnapshot);
  const speech = useSyncExternalStore(
    subscribeSpeechPreferences,
    getSpeechPreferencesSnapshot,
    getServerSpeechPreferencesSnapshot,
  );
  const look = avatarLook(avatarId ?? "emerald");

  function toggleSound() {
    const next = !muted;
    setChildSfxMuted(next);
    if (!next) playChildFeedback("tap");
  }

  function toggleVoice() {
    if (speech.enabled) stopSpeaking();
    saveSpeechPreferences({ enabled: !speech.enabled });
    playChildFeedback("tap");
  }

  return (
    <div className="mx-auto mb-3 flex max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-card-border bg-card/80 px-3 py-2 shadow-sm backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-1.5" role="navigation" aria-label="Learning worlds">
        {WORLDS.map((world) => {
          const active = pathname === world.href || pathname.startsWith(world.href + "/");
          return (
            <Link
              key={world.href}
              href={world.href}
              onClick={() => playChildFeedback("tap")}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition sm:text-sm",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-foreground/75 hover:bg-foreground/10 hover:text-foreground",
              )}
              aria-current={active ? "page" : undefined}
            >
              <span aria-hidden="true">{world.icon}</span>
              <span>{world.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <ChildNotificationsBell />

        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={!speech.enabled}
          aria-label={speech.enabled ? "Turn read-aloud voice off" : "Turn read-aloud voice on"}
          title={speech.enabled ? "Read-aloud voice on" : "Read-aloud voice off"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-card-border bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground/80 transition hover:bg-foreground/10"
        >
          {speech.enabled ? (
            <Ear className="size-4 text-primary" aria-hidden="true" />
          ) : (
            <EarOff className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{speech.enabled ? "Voice" : "Voice off"}</span>
        </button>

        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={muted}
          aria-label={muted ? "Turn sound effects on" : "Mute sound effects"}
          title={muted ? "Sound effects off" : "Sound effects on"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-card-border bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground/80 transition hover:bg-foreground/10"
        >
          {muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4 text-primary" aria-hidden="true" />}
          <span className="hidden sm:inline">{muted ? "Muted" : "Sounds"}</span>
        </button>

        <Link
          href="/child/customize"
          onClick={() => playChildFeedback("tap")}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-card-border bg-background/60 py-1 pl-1.5 pr-3 text-xs font-bold text-foreground transition hover:bg-foreground/10"
          title="Make it yours"
        >
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-full bg-linear-to-br text-sm ring-2",
              look.gradient,
              look.ring,
            )}
            aria-hidden="true"
          >
            {look.emoji}
          </span>
          <span className="max-w-24 truncate">{firstName || "Explorer"}</span>
        </Link>
      </div>
    </div>
  );
}
