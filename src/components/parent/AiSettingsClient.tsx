"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, ShieldCheck } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ParentCard } from "@/components/parent/ParentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { ChildDto } from "@/lib/parent/dto";
import { avatarLook } from "@/lib/parent/format";

export function AiSettingsClient({ initialChildren }: { initialChildren: ChildDto[] }) {
  const router = useRouter();
  const { patch, ready } = useAuthFetch();
  const [items, setItems] = useState<ChildDto[]>(initialChildren);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function toggle(child: ChildDto) {
    setBusyId(child.id);
    setMessage(null);
    const aiTutorEnabled = !child.aiTutorEnabled;
    try {
      const result = await patch(`/api/parent/children/${child.id}/permissions`, {
        aiTutorEnabled,
        lessonsEnabled: child.lessonsEnabled,
        quizzesEnabled: child.quizzesEnabled,
        gamesEnabled: child.gamesEnabled,
      });
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error?.message ?? "Could not update AI Tutor access." });
        return;
      }
      setItems((current) => current.map((item) => (item.id === child.id ? (result.child as ChildDto) : item)));
      setMessage({
        tone: "success",
        text: `AI Tutor access is ${aiTutorEnabled ? "enabled" : "disabled"} for ${child.firstName}.`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <ParentCard title="AI Tutor access" description="You decide which children can use AI-assisted learning." icon={Bot} tone="emerald">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
            <p className="font-semibold text-foreground">No children to configure yet</p>
            <Link href="/parent/children/new" className="mt-3 inline-block text-sm font-semibold text-emerald-600 hover:underline">
              Add a child profile
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((child) => {
              const look = avatarLook(child.avatarId);
              return (
                <li key={child.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-foreground/10 bg-foreground/5 p-4">
                  <span className={`flex size-11 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-xl`}>{look.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{child.firstName} {child.lastName ?? ""}</p>
                    <p className="text-xs text-foreground/50">{child.ageGroup.name} · AI Tutor {child.aiTutorEnabled ? "enabled" : "disabled"}</p>
                  </div>
                  {child.status === "paused" && (
                    <span className="rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-600">Account paused</span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggle(child)}
                    disabled={busyId === child.id || !ready}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${child.aiTutorEnabled ? "border-rose-400/30 text-rose-600 hover:bg-rose-400/10" : "border-emerald-400/30 text-emerald-600 hover:bg-emerald-400/10"}`}
                  >
                    {child.aiTutorEnabled ? <ShieldCheck className="size-3.5" aria-hidden /> : <Bot className="size-3.5" aria-hidden />}
                    {child.aiTutorEnabled ? "Disable AI Tutor" : "Enable AI Tutor"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </ParentCard>

      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5 text-sm leading-relaxed text-foreground/60">
        <p className="font-semibold text-foreground">How parent controls work</p>
        <p className="mt-2">
          AI Tutor access is off by default for every new child. A paused account cannot use the tutor even if this toggle is enabled. Changes take effect on the server immediately.
        </p>
      </div>
    </div>
  );
}
