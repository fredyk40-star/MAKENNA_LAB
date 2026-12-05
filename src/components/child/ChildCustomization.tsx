"use client";

import { useSyncExternalStore, useState } from "react";
import { useRouter } from "next/navigation";

import { AVATAR_IDS } from "@/lib/validation/parent";
import type { ChildThemeId } from "@/lib/child-customization";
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
};

const themes: Array<{ id: ChildThemeId; label: string; description: string; preview: string }> = [
  { id: "dark", label: "Night Sky", description: "A cosy dark learning space.", preview: "bg-[#0a0618]" },
  { id: "light", label: "Bright Day", description: "A light and sunny learning space.", preview: "bg-[#d9d9e2]" },
];

export function ChildCustomization({ avatarId, firstName, theme }: Props) {
  const router = useRouter();
  const [selectedAvatar, setSelectedAvatar] = useState(avatarId);
  const [selectedTheme, setSelectedTheme] = useState<ChildThemeId>(theme);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const speech = useSyncExternalStore(
    subscribeSpeechPreferences,
    getSpeechPreferencesSnapshot,
    getServerSpeechPreferencesSnapshot,
  );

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

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-8">
      <header className="mb-7 text-center">
        <div className={`mx-auto mb-3 flex size-20 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-4xl ring-4 ${look.ring}`} aria-hidden="true">
          {look.emoji}
        </div>
        <h1 className="text-3xl font-extrabold text-foreground">Make it yours, {firstName}!</h1>
        <p className="mt-2 text-foreground/70">Choose an avatar and a colour style for your learning space.</p>
      </header>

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
                className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-linear-to-br ${option.gradient} text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-white ring-4 ring-primary/40" : "border-transparent opacity-75 hover:opacity-100"}`}
              >
                <span className="text-3xl" aria-hidden="true">{option.emoji}</span>
                <span className="text-xs font-bold capitalize">{id}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="mb-3 text-lg font-bold text-foreground">Choose your colour style</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {themes.map((option) => {
            const selected = selectedTheme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedTheme(option.id)}
                className={`flex min-h-24 items-center gap-4 rounded-2xl border-2 p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/10" : "border-card-border bg-background hover:bg-foreground/5"}`}
              >
                <span className={`size-12 shrink-0 rounded-full border border-card-border ${option.preview}`} aria-hidden="true" />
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
              <span className="block font-bold text-foreground">
                Read aloud {speech.enabled ? "is on" : "is off"}
              </span>
              <span className="mt-1 block text-sm text-foreground/65">
                Tap to turn the talking voice {speech.enabled ? "off" : "on"}.
              </span>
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
        <p className="mt-2 text-xs text-foreground/50">
          Saved on this device only, so it also works offline.
        </p>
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
