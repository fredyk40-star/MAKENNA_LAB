"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, Pause, Play, Plus, ShieldCheck, UserRound } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ParentCard } from "@/components/parent/ParentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { ChildDto } from "@/lib/parent/dto";
import { avatarLook, formatDate } from "@/lib/parent/format";

export function ChildrenList({ initialChildren }: { initialChildren: ChildDto[] }) {
  const router = useRouter();
  const { post } = useAuthFetch();
  const [items, setItems] = useState<ChildDto[]>(initialChildren);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function toggleStatus(child: ChildDto) {
    setBusyId(child.id);
    setMessage(null);
    const nextStatus = child.status === "active" ? "paused" : "active";
    try {
      const result = await post(`/api/parent/children/${child.id}/status`, { status: nextStatus });
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error?.message ?? "Could not update access." });
        return;
      }
      setItems((current) =>
        current.map((item) => (item.id === child.id ? (result.child as ChildDto) : item)),
      );
      setMessage({
        tone: "success",
        text: `${child.firstName}'s access is now ${nextStatus}.`,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ParentCard
      title="Child profiles"
      description="Only children linked to your account are shown here."
      icon={UserRound}
      tone="emerald"
      action={
        <Link href="/parent/children/new" className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-foreground shadow-lg shadow-emerald-500/20">
          <Plus className="size-4" aria-hidden /> Add child
        </Link>
      }
    >
      {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
          <p className="font-semibold text-foreground">No child profiles yet</p>
          <p className="mt-1 text-sm text-foreground/55">Create a profile to get started with personalised learning.</p>
          <Link href="/parent/children/new" className="mt-4 inline-flex rounded-full border border-emerald-400/30 px-5 py-2 text-sm font-semibold text-emerald-600">
            Create the first profile
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((child) => {
            const look = avatarLook(child.avatarId);
            return (
              <li key={child.id} className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5">
                <div className="flex items-start gap-4">
                  <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br ${look.gradient} text-2xl ring-2 ${look.ring}`}>
                    {look.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">{child.firstName} {child.lastName ?? ""}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${child.status === "active" ? "bg-emerald-400/15 text-emerald-600" : "bg-amber-400/15 text-amber-600"}`}>
                        {child.status === "active" ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-foreground/50">{child.ageGroup.name} · Age {child.ageYears} · {child.schoolClass}</p>
                    <p className="mt-1 text-xs text-foreground/40">Username: <span className="text-foreground/65">{child.username}</span></p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {child.learningInterests.slice(0, 3).map((interest) => (
                    <span key={interest} className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[11px] capitalize text-foreground/60">
                      {interest.replace(/-/g, " ")}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-foreground/10 pt-4">
                  <Link href={`/parent/children/${child.id}`} className="rounded-full border border-foreground/20 px-4 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-foreground/10">
                    Manage profile
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === child.id}
                    onClick={() => toggleStatus(child)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 disabled:opacity-50"
                  >
                    {child.status === "active" ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
                    {child.status === "active" ? "Pause access" : "Resume access"}
                  </button>
                  <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-foreground/35">
                    {child.aiTutorEnabled ? <Bot className="size-3.5 text-emerald-600" aria-hidden /> : <ShieldCheck className="size-3.5" aria-hidden />}
                    Added {formatDate(child.createdAt)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ParentCard>
  );
}
