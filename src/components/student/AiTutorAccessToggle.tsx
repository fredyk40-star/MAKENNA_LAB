"use client";

import { useState } from "react";
import { Bot } from "lucide-react";
import { useRouter } from "next/navigation";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

export function AiTutorAccessToggle({ enabled }: { enabled: boolean }) {
  const { patch } = useAuthFetch();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setMessage(null);
    const result = await patch("/api/student/ai-tutor", { enabled: !enabled });
    setBusy(false);
    if (result.ok) {
      router.refresh();
      return;
    }
    setMessage(
      typeof result.error?.message === "string"
        ? result.error.message
        : "Could not update the AI tutor setting. Try again.",
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Bot className="size-4" aria-hidden />
        {busy ? "Saving…" : enabled ? "Disable AI Tutor" : "Enable AI Tutor"}
      </button>
      {message && <p className="text-xs text-foreground/55">{message}</p>}
    </div>
  );
}
