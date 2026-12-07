"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { AVATAR_IDS } from "@/lib/validation/parent";
import { CHILD_THEME_OPTIONS, type ChildThemeId } from "@/lib/child-customization";
import { avatarLook } from "@/lib/parent/format";
import { speakText } from "@/lib/speech/engine";
import {
  getServerSpeechPreferencesSnapshot,
  getSpeechPreferencesSnapshot,
  saveSpeechPreferences,
  SPEECH_RATE_OPTIONS,
  subscribeSpeechPreferences,
} from "@/lib/speech/preferences";

type Props = {
  avatarId: string;
  firstName: string;
  theme: ChildThemeId;
  completedMissions?: number;
  currentStreak?: number;
};

type FrameId = "none" | "gold" | "rainbow";
const FRAME_KEY = "makenna:child-frame";

const frames: Array<{ id: FrameId; label: string; className: string; unlockAt: number; description: string }> = [
  { id: "none", label: "No frame", className: "ring-4 ring-transparent", unlockAt: 0, description: "Simple and clean." },
  { id: "gold", label: "Gold frame", className: "ring-4 ring-amber-300 shadow-[0_0_0_6px_rgba(251,191,36,0.2)]", unlockAt: 3, description: "Unlock by completing 3 missions." },
  { id: "rainbow", label: "Rainbow frame", className: "ring-4 ring-fuchsia-300 shadow-[0_0_0_6px_rgba(217,70,239,0.18)]", unlockAt: 7, description: "Unlock by a 7-day streak or 7 missions." },
];

function frameUnlocked(frame: FrameId, completedMissions: number, currentStreak: number): boolean {
  if (frame === "none") return true;
  if (frame === "gold") return completedMissions >= 3;
  return completedMissions >= 7 || currentStreak >= 7;
}

function readFrame(): FrameId {
  try {
    const value = localStorage.getItem(FRAME_KEY);
    if (value === "gold" || value === "rainbow" || value === "none") return value;
  } catch {}
  return "none";
}

export function ChildCustomization({ avatarId, firstName, theme, completedMissions = 0, currentStreak = 0 }: Props) {
  const router = useRouter();
  const [selectedAvatar, setSelectedAvatar] = useState(avatarId);
  const [selectedTheme, setSelectedTheme] = useState<ChildThemeId>(theme);
  const [selectedFrame, setSelectedFrame] = useState<FrameId>(() => {
    if (typeof window === "undefined") return "none";
    return readFrame();
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const speech = useSyncExternalStore(
    subscribeSpeechPreferences,
    getSpeechPreferencesSnapshot,
    getServerSpeechPreferencesSnapshot,
  );


  // Live preview: apply selected theme to the portal shell.
  useEffect(() => {
    const portal = document.querySelector<HTMLElement>("[data-child-portal]");
    if (!portal) return;
    const previous = portal.dataset.theme;
    portal.dataset.theme = selectedTheme;
    return () => {
      if (portal.dataset.theme === selectedTheme) portal.dataset.theme = previous;
    };
  }, [selectedTheme]);

  async function saveCustomization() {
    setSaving(true);
    setMessage("");

    try {
      const portal = document.querySelector<HTMLElement>("[data-child-portal]");
      if (!portal) throw new Error("Could not find your learning space. Please reload and try again.");

      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      if (!csrfResponse.ok) throw new Error("Could not start a secure save. Please try again.");
      const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
      if (!csrfData.csrfToken) throw new Error("Could not start a secure save. Please try again.");

      const response = await fetch("/api/child/customization", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfData.csrfToken,
        },
        body: JSON.stringify({ avatarId: selectedAvatar, theme: selectedTheme }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: { message?: string } };
      if (!response.ok || !result.ok) {
        throw new Error(result.error?.message ?? "Could not save your choices. Please try again.");
      }

      try { localStorage.setItem(FRAME_KEY, selectedFrame); } catch {}
      portal.dataset.theme = selectedTheme;
      setMessage("Saved! Your learning space is ready.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your choices. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const look = avatarLook(selectedAvatar);
  const activeFrame = frames.find((frame) => frame.id === selectedFrame) ?? frames[0];
  const frameIsUnlocked = frameUnlocked(selectedFrame, completedMissions, currentStreak);
  const effectiveFrameClass = frameIsUnlocked ? activeFrame.className : frames[0].className;

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-8">
      <header className="mb-7 text-center">
        <div className={`mx-auto mb-3 flex size-20 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-4xl ${effectiveFrameClass}`} aria-hidden="true">
          {look.emoji}
        </div>
        <h1 className="text-3xl font-extrabold text-foreground">Make it yours, {firstName}!</h1>
        <p className="mt-2 text-foreground/70">Choose an avatar, frame, and colour style for your learning space.</p>
        <p className="mt-2 text-xs text-foreground/55">Missions done: {completedMissions} · Streak: {currentStreak} day{currentStreak === 1 ? "" : "s"}</p>
      </header>

      <div className="mb-7 rounded-2xl border border-card-border bg-background/60 p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-foreground/55">Live preview</p>
        <div className="mt-3 flex items-center gap-4">
          <div className={`flex size-16 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-3xl ${effectiveFrameClass}`} aria-hidden="true">
            {look.emoji}
          </div>
          <div>
            <p className="font-bold text-foreground">{firstName}&apos;s space</p>
            <p className="text-sm text-foreground/65">Theme: {CHILD_THEME_OPTIONS.find((t) => t.id === selectedTheme)?.label ?? selectedTheme}</p>
            <p className="text-sm text-foreground/65">Frame: {activeFrame.label}{!frameIsUnlocked ? " (locked)" : ""}</p>
          </div>
        </div>
      </div>

      <fieldset>
        <legend className="mb-3 text-lg font-bold text-foreground">Pick your avatar</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {AVATAR_IDS.map((id) => {
            const option = avatarLook(id);
            const selected = selectedAvatar === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={`${id} avatar`}
                aria-pressed={selected}
                onClick={() => setSelectedAvatar(id)}
                className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-linear-to-br ${option.gradient} text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-white ring-4 ring-primary/40" : "border-transparent opacity-80 hover:opacity-100"}`}
              >
                <span className="text-3xl" aria-hidden="true">{option.emoji}</span>
                <span className="text-xs font-bold capitalize">{id}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="mb-3 text-lg font-bold text-foreground">Pick a special frame</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {frames.map((frame) => {
            const unlocked = frameUnlocked(frame.id, completedMissions, currentStreak);
            const selected = selectedFrame === frame.id;
            return (
              <button
                key={frame.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  if (!unlocked) {
                    setMessage(`${frame.label} is locked: ${frame.description}`);
                    return;
                  }
                  setSelectedFrame(frame.id);
                }}
                className={`rounded-2xl border-2 p-4 text-left transition ${selected ? "border-primary bg-primary/10" : "border-card-border bg-background hover:bg-foreground/5"} ${!unlocked ? "opacity-70" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`inline-flex size-10 items-center justify-center rounded-full bg-foreground/10 text-lg ${frame.className}`} aria-hidden="true">★</span>
                  <div>
                    <p className="font-bold text-foreground">{frame.label} {!unlocked ? "🔒" : ""}</p>
                    <p className="text-xs text-foreground/60">{frame.description}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-foreground/50">Frames are saved on this device.</p>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="mb-3 text-lg font-bold text-foreground">Choose your colour style</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {CHILD_THEME_OPTIONS.map((option) => {
            const selected = selectedTheme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedTheme(option.id)}
                className={`flex min-h-24 items-center gap-4 rounded-2xl border-2 p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/10" : "border-card-border bg-background hover:bg-foreground/5"}`}
              >
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-full border border-card-border text-xl ${option.previewClass}`} aria-hidden="true">
                  {option.emoji}
                </span>
                <span>
                  <span className="block font-bold text-foreground">{option.label}</span>
                  <span className="mt-1 block text-sm text-foreground/65">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="mb-3 text-lg font-bold text-foreground">Sound and voice</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={speech.enabled}
            onClick={() => saveSpeechPreferences({ enabled: !speech.enabled })}
            className={`flex min-h-24 items-center gap-4 rounded-2xl border-2 p-4 text-left transition ${speech.enabled ? "border-primary bg-primary/10" : "border-card-border bg-background hover:bg-foreground/5"}`}
          >
            <span className="text-3xl" aria-hidden="true">{speech.enabled ? "🔊" : "🔇"}</span>
            <span>
              <span className="block font-bold text-foreground">Read aloud {speech.enabled ? "is on" : "is off"}</span>
              <span className="mt-1 block text-sm text-foreground/65">Tap to turn the talking voice {speech.enabled ? "off" : "on"}.</span>
            </span>
          </button>

          <div className="rounded-2xl border-2 border-card-border bg-background p-4">
            <p className="font-bold text-foreground">Voice speed</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SPEECH_RATE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={speech.rate === option.id}
                  onClick={() => saveSpeechPreferences({ rate: option.id })}
                  className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${speech.rate === option.id ? "border-primary bg-primary/15 text-foreground" : "border-card-border text-foreground/70 hover:bg-foreground/5"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!speech.enabled}
              onClick={() => speakText("Hello! I can read your lessons to you.")}
              className="mt-3 min-h-10 rounded-full border border-card-border px-4 text-sm font-semibold text-foreground transition hover:bg-foreground/5 disabled:opacity-40"
            >
              Hear a sample
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-foreground/50">Saved on this device only, so it also works offline.</p>
      </fieldset>

      <button
        type="button"
        disabled={saving}
        onClick={() => void saveCustomization()}
        className="mt-7 min-h-14 w-full rounded-2xl bg-primary px-5 py-3 text-lg font-extrabold text-primary-foreground transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save my choices"}
      </button>
      <p role="status" aria-live="polite" className="mt-3 min-h-6 text-center text-sm font-semibold text-foreground/75">
        {message}
      </p>
    </section>
  );
}
