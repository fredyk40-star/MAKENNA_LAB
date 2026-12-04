"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookOpen, CloudOff, Send, Sparkles, Wifi } from "lucide-react";

import { buildOfflineTutorReply, type OfflineTutorLesson } from "@/lib/ai/offline-tutor";
import { TUTOR_QUICK_ACTIONS, type TutorAgeBand } from "@/lib/ai/tutor-persona";
import {
  loadCachedTutorLessons,
  loadOfflineTutorPrefs,
  saveOfflineTutorPrefs,
  type OfflineTutorPrefs,
} from "@/lib/pwa/offline-tutor-pack";
import type { TutorSourceDto } from "@/lib/student/dto";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: TutorSourceDto[];
};

const QUICK_ACTIONS = TUTOR_QUICK_ACTIONS.filter((action) =>
  ["simpler", "example", "hint", "practice", "summary", "feedback"].includes(action.id),
);

const AGE_LABELS: Record<TutorAgeBand, string> = {
  "5-7": "Ages 5–7 · very short sentences",
  "8-11": "Ages 8–11 · simple steps",
  "12-15": "Ages 12–15 · more detail",
};

function subscribeToConnectivity(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `offline-${crypto.randomUUID()}`;
  return `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function Sources({ sources }: { sources: TutorSourceDto[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 border-t border-foreground/10 pt-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300/70">
        From your saved lessons
      </p>
      <ul className="mt-1.5 space-y-1">
        {sources.map((source) => (
          <li key={source.id} className="text-[11px] leading-relaxed text-foreground/55">
            <span className="font-semibold text-foreground/75">{source.title || source.lessonTitle}</span>
            {" · "}
            {source.subjectName} · {source.lessonTitle}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OfflineTutorClient() {
  const online = useSyncExternalStore(subscribeToConnectivity, getOnlineSnapshot, () => true);
  const [prefs, setPrefs] = useState<OfflineTutorPrefs | null | undefined>(undefined);
  const [lessons, setLessons] = useState<OfflineTutorLesson[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const localIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      void (async () => {
        const [savedPrefs, savedLessons] = await Promise.all([
          Promise.resolve(loadOfflineTutorPrefs()),
          loadCachedTutorLessons(),
        ]);
        if (!active) return;
        const requestedLesson =
          typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("lesson");
        const validLesson = requestedLesson && /^[a-zA-Z0-9_-]{1,120}$/.test(requestedLesson) ? requestedLesson : null;
        const effectivePrefs =
          validLesson && savedPrefs ? saveOfflineTutorPrefs({ lastLessonId: validLesson }) ?? savedPrefs : savedPrefs;
        setPrefs(effectivePrefs);
        setLessons(savedLessons);
        setLoading(false);
      })();
    });
    return () => {
      active = false;
    };
  }, []);

  function changeAgeBand(ageBand: TutorAgeBand) {
    const next = saveOfflineTutorPrefs({ ageBand });
    if (next) setPrefs(next);
  }

  function fillPrompt(prompt: string) {
    setInput(prompt);
    inputRef.current?.focus();
  }

  function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || !prefs || prefs.enabled === false) return;

    localIdRef.current += 1;
    const userMessage: ChatMessage = { id: `local-${Date.now()}-${localIdRef.current}`, role: "user", content: message };
    const reply = buildOfflineTutorReply({
      message,
      ageBand: prefs.ageBand,
      lessons,
      activeLessonId: prefs.lastLessonId,
    });
    const assistantMessage: ChatMessage = {
      id: newId(),
      role: "assistant",
      content: reply.answer,
      sources: reply.sources,
    };

    setInput("");
    setMessages((current) => [...current, userMessage, assistantMessage]);
    inputRef.current?.focus();
  }

  function startFresh() {
    setMessages([]);
    setInput("");
  }

  if (loading || prefs === undefined) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10 sm:px-7">
        <div className="h-40 animate-pulse rounded-3xl bg-foreground/5" />
        <div className="h-24 animate-pulse rounded-3xl bg-foreground/5" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-10 sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/offline" className="text-sm text-emerald-300 hover:underline">
          ← Offline home
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/60">
          {online ? <Wifi className="size-3.5" aria-hidden /> : <CloudOff className="size-3.5 text-amber-300" aria-hidden />}
          {online ? "Online · still using saved lessons" : "Offline"}
        </span>
      </div>

      <header className="rounded-3xl border border-foreground/10 bg-linear-to-br from-white/10 to-white/[0.03] p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
          <Sparkles className="size-4" aria-hidden /> Makenna AI
        </p>
        <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">Offline tutor</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-foreground/65">
          This tutor answers only from lessons you saved on this device. It works without internet, cannot invent
          curriculum facts, and keeps this chat on your device.
        </p>
      </header>

      {prefs === null ? (
        <div className="rounded-3xl border border-amber-400/25 bg-amber-400/10 p-6">
          <h2 className="text-lg font-bold text-amber-100">One quick setup</h2>
          <p className="mt-2 text-sm leading-relaxed text-amber-100/75">
            Open Makenna AI once while connected so this device knows your reading level and your parent&apos;s tutor
            setting. After that, this page works offline.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/student/ai-tutor"
              className="rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-foreground"
            >
              Open Makenna AI
            </Link>
            <Link
              href="/offline/lessons"
              className="rounded-full border border-foreground/20 px-4 py-2 text-sm font-semibold text-foreground/80"
            >
              Saved lessons
            </Link>
          </div>
        </div>
      ) : prefs.enabled === false ? (
        <div className="rounded-3xl border border-rose-400/25 bg-rose-400/10 p-6">
          <h2 className="text-lg font-bold text-rose-100">Makenna AI is turned off</h2>
          <p className="mt-2 text-sm leading-relaxed text-rose-100/75">
            Your parent turned off the tutor for this account. Ask your parent to turn it back on, then open Makenna AI
            while connected once more.
          </p>
        </div>
      ) : (
        <>
          {lessons.length === 0 && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-100/80">
              No saved lessons were found on this device. Open a lesson while connected and tap{" "}
              <strong>Save for offline</strong>, then come back.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-foreground/60">
              <BookOpen className="size-4 text-emerald-300" aria-hidden />
              {lessons.length} saved {lessons.length === 1 ? "lesson" : "lessons"} available
            </div>
            <label className="flex items-center gap-2 text-xs text-foreground/60">
              <span>Reading level</span>
              <select
                value={prefs.ageBand}
                onChange={(event) => changeAgeBand(event.target.value as TutorAgeBand)}
                className="rounded-lg border border-foreground/15 bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-emerald-400/60"
              >
                {(Object.keys(AGE_LABELS) as TutorAgeBand[]).map((band) => (
                  <option key={band} value={band}>
                    {AGE_LABELS[band]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => fillPrompt(action.prompt)}
                className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-100 transition hover:border-emerald-400/50 hover:bg-emerald-400/15"
              >
                {action.label}
              </button>
            ))}
          </div>

          <div
            aria-live="polite"
            className="min-h-56 space-y-3 rounded-3xl border border-foreground/10 bg-black/25 p-4"
          >
            {messages.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-foreground/50">
                <Sparkles className="size-4" aria-hidden /> Ask about a lesson you saved to start.
              </p>
            ) : (
              messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <div
                    key={message.id}
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser ? "ml-auto bg-emerald-400/15 text-emerald-50" : "mr-auto bg-foreground/8 text-foreground/75"
                    }`}
                  >
                    <p
                      className={`mb-1 text-[11px] font-semibold uppercase tracking-wide ${
                        isUser ? "text-emerald-200/70" : "text-sky-200/70"
                      }`}
                    >
                      {isUser ? "You" : "Makenna AI"}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    {message.sources && <Sources sources={message.sources} />}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">Your chat</p>
            <button
              type="button"
              onClick={startFresh}
              disabled={messages.length === 0}
              className="rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/65 transition hover:border-emerald-400/40 disabled:opacity-40"
            >
              Start fresh
            </button>
          </div>

          <form onSubmit={send} className="space-y-2" suppressHydrationWarning>
            <label htmlFor="offline-tutor-message" className="block text-xs font-semibold text-foreground/70">
              Ask Makenna AI
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="offline-tutor-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type a question about a saved lesson…"
                maxLength={2000}
                autoComplete="off"
                aria-describedby="offline-tutor-privacy"
                className="min-w-0 flex-1 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/60"
                suppressHydrationWarning
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
                aria-label="Send question to Makenna AI"
              >
                <Send className="size-4" aria-hidden />
              </button>
            </div>
            <p id="offline-tutor-privacy" className="text-[11px] leading-relaxed text-foreground/40">
              This chat is not sent to a server and is not saved after you close the page. Answers come only from
              lessons saved on this device.
            </p>
          </form>
        </>
      )}
    </div>
  );
}
