"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CloudOff, RotateCcw, Send, Sparkles } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { MakennaTutorRobot } from "@/components/student/MakennaTutorRobot";
import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { buildOfflineTutorReply } from "@/lib/ai/offline-tutor";
import type {
  AiConversationDto,
  AiMessageDto,
  StudentAiTutorData,
  TutorSourceDto,
} from "@/lib/student/dto";
import { loadCachedTutorLessons, loadOfflineTutorPrefs, saveOfflineTutorPrefs } from "@/lib/pwa/offline-tutor-pack";

const SUBJECT_EMOJIS: Record<string, string> = {
  math: "➕",
  maths: "➕",
  mathematics: "➕",
  english: "📖",
  reading: "📖",
  science: "🔬",
  history: "🏛️",
  geography: "🌍",
  social: "🌍",
  art: "🎨",
  music: "🎵",
  technology: "💻",
  computer: "💻",
  physical: "🏃",
  health: "❤️",
};

function subjectEmoji(subjectName: string): string {
  const subject = subjectName.toLowerCase();
  for (const [key, emoji] of Object.entries(SUBJECT_EMOJIS)) {
    if (subject.includes(key)) return emoji;
  }
  return "📘";
}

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

function getServerOnlineSnapshot(): boolean {
  return true;
}

function LessonSources({
  sources,
  ageBand,
}: {
  sources: TutorSourceDto[];
  ageBand: StudentAiTutorData["ageBand"];
}) {
  if (sources.length === 0) return null;

  return (
    <div className="mt-3 border-t border-foreground/10 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-600/70">
        From your approved lessons
      </p>
      <ul className="mt-2 space-y-2">
        {sources.map((source) => (
          <li key={`${source.id}-${source.lessonId}`} className="rounded-xl border border-foreground/10 bg-foreground/5 p-2.5">
            <p className="text-xs font-medium text-foreground/75">{source.title || source.lessonTitle}</p>
            <p className="mt-0.5 text-[11px] text-foreground/40">{source.subjectName} · {source.lessonTitle}</p>
            {source.snippet && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground/55">{source.snippet}</p>
            )}
            {ageBand === "5-7" && source.imageAvailable && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-sky-400/20 bg-sky-400/5 p-2">
                <span aria-hidden className="text-xl">{subjectEmoji(source.subjectName)}</span>
                <div>
                  <p className="text-[11px] font-semibold text-sky-600">Picture from this lesson resource</p>
                  <p className="text-[11px] text-foreground/55">{source.lessonTitle}</p>
                  <p className="mt-0.5 text-[10px] text-foreground/40">
                    This is from the lesson, not something Makenna AI looked at.
                  </p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AiTutorClient({ data }: { data: StudentAiTutorData }) {
  const { post, del, ready, csrfError } = useAuthFetch();
  const online = useSyncExternalStore(subscribeToConnectivity, getOnlineSnapshot, getServerOnlineSnapshot);
  const inputRef = useRef<HTMLInputElement>(null);
  const localIdRef = useRef(0);
  const [messages, setMessages] = useState<AiMessageDto[]>(data.conversation?.messages ?? []);
  const [conversationId, setConversationId] = useState<string | undefined>(data.conversation?.id);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const tutorEnabled = data.identity.permissions.aiTutorEnabled;
  const canSend = Boolean(input.trim()) && !busy && (online ? ready : true);

  useEffect(() => {
    // Remember only the age band and the parent's tutor setting so the
    // standalone offline page can respect the same permission.
    saveOfflineTutorPrefs({ ageBand: data.ageBand, enabled: tutorEnabled });
  }, [data.ageBand, tutorEnabled]);

  function fillFromQuickAction(prompt: string) {
    setNotice(null);
    setInput(prompt);
    inputRef.current?.focus();
  }

  function offlineAllowed(): boolean {
    const prefs = loadOfflineTutorPrefs();
    return prefs ? prefs.enabled !== false : tutorEnabled;
  }

  async function answerOffline(message: string): Promise<void> {
    const prefs = loadOfflineTutorPrefs();
    const lessons = await loadCachedTutorLessons();
    const reply = buildOfflineTutorReply({
      message,
      ageBand: prefs?.ageBand ?? data.ageBand,
      lessons,
      activeLessonId: prefs?.lastLessonId ?? null,
    });

    localIdRef.current += 1;
    setMessages((current) => [
      ...current,
      {
        id: `offline-${Date.now()}-${localIdRef.current}`,
        role: "assistant",
        content: reply.answer,
        createdAt: new Date().toISOString(),
        intent: reply.intent,
        sources: reply.sources,
      },
    ]);
    setOfflineNotice(
      lessons.length > 0
        ? "You're offline. Makenna AI used the lessons saved on this device."
        : "You're offline and no lessons are saved on this device yet. Save a lesson for offline to give Makenna AI something to use.",
    );
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || busy) return;
    if (!online && !offlineAllowed()) {
      setError("Makenna AI is turned off. Ask your parent to turn it back on.");
      return;
    }

    setInput("");
    setError(null);
    setNotice(null);
    setOfflineNotice(null);
    setBusy(true);

    let optimisticId: string | null = null;
    try {
      localIdRef.current += 1;
      const pendingId = `local-${Date.now()}-${localIdRef.current}`;
      optimisticId = pendingId;
      setMessages((current) => [
        ...current,
        { id: pendingId, role: "user", content: message, createdAt: new Date().toISOString() },
      ]);

      if (!online) {
        await answerOffline(message);
        return;
      }
      if (!ready) {
        throw new Error("Just a moment — the secure chat is still getting ready.");
      }

      const response = await post("/api/student/ai-tutor", {
        message,
        ...(conversationId ? { conversationId } : {}),
      });
      if (!response.ok) {
        throw new Error(response.error?.message ?? "The tutor couldn't answer just yet.");
      }
      const conversation = response.conversation as AiConversationDto | undefined;
      if (!conversation || !Array.isArray(conversation.messages)) {
        throw new Error("The tutor didn't send back a chat. Please try again.");
      }

      setConversationId(conversation.id);
      setMessages(conversation.messages);
    } catch (caught) {
      const networkFailure = caught instanceof TypeError;
      if (!networkFailure || navigator.onLine) {
        const failedId = optimisticId;
        if (failedId) {
          setMessages((current) => current.filter((item) => item.id !== failedId));
        }
        setInput(message);
        setError(
          `Oops — ${caught instanceof Error ? caught.message : "The tutor couldn't answer just yet. Please try again."}`,
        );
      } else {
        // The connection dropped between the online check and the request:
        // answer from saved lessons instead of losing the child's question.
        try {
          await answerOffline(message);
        } catch {
          const failedId = optimisticId;
          if (failedId) {
            setMessages((current) => current.filter((item) => item.id !== failedId));
          }
          setInput(message);
          setError("Oops — the connection dropped and the offline tutor could not answer. Please try again.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function startNewChat() {
    if (busy) return;
    setError(null);
    setNotice(null);
    setOfflineNotice(null);

    if (!online) {
      setMessages([]);
      setConversationId(undefined);
      setInput("");
      setOfflineNotice("Fresh offline chat started. Answers still come from saved lessons.");
      return;
    }
    if (!ready) return;

    setBusy(true);
    try {
      const response = await del("/api/student/ai-tutor", { conversationId });
      if (!response.ok) {
        throw new Error(response.error?.message ?? "We couldn't start a fresh chat. Please try again.");
      }
      setMessages([]);
      setConversationId(undefined);
      setInput("");
      setNotice("Fresh chat started. What would you like to learn?");
    } catch (caught) {
      setError(
        `Oops — ${caught instanceof Error ? caught.message : "We couldn't start a fresh chat. Please try again."}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <StudentCard
      title={data.tutorName}
      description="A patient helper for questions about your lessons."
      icon={Sparkles}
      tone="emerald"
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/55">
          {online ? (
            `Chats kept for ${data.retentionDays} days`
          ) : (
            <>
              <CloudOff className="size-3.5 text-amber-600" aria-hidden /> Offline · saved lessons
            </>
          )}
        </span>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <MakennaTutorRobot className="size-20 shrink-0 drop-shadow-[0_0_18px_rgba(52,211,153,0.25)] sm:size-24" />
        <div>
          <p className="text-base font-semibold text-foreground">Hi, I&apos;m {data.tutorName}!</p>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-foreground/60">
            I answer questions you type using your approved lessons. I don&apos;t have a camera or a microphone.
          </p>
        </div>
      </div>

      {!tutorEnabled ? (
        <div className="mt-5">
          <Alert tone="info">
            {data.tutorName} is turned off for this account. Ask your parent to turn it back on.
          </Alert>
        </div>
      ) : !data.available && online ? (
        <div className="mt-5">
          <Alert tone="info">
            {data.tutorName} is temporarily unavailable. Please try again later. If this keeps happening, ask your
            parent or teacher for help.
          </Alert>
        </div>
      ) : (
        <div className="mt-3 space-y-3 sm:mt-5 sm:space-y-4">
          {!online && (
            <Alert tone="info">
              You&apos;re offline. {data.tutorName} will answer from lessons saved on this device, and this chat is not
              sent to the server.
            </Alert>
          )}
          {csrfError && online && (
            <Alert tone="info">The secure chat didn&apos;t load. Please refresh this page and try again.</Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}
          {notice && (
            <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-600">
              {notice}
            </p>
          )}
          {offlineNotice && (
            <p role="status" className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-600">
              {offlineNotice}
            </p>
          )}

          {data.quickActions.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-foreground/60">Need a starting point?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.quickActions.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    disabled={busy}
                    onClick={() => fillFromQuickAction(action.prompt)}
                    className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-600 transition hover:border-emerald-400/50 hover:bg-emerald-400/15 disabled:opacity-40"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-foreground/40">Pick one to fill the box, then press send when you&apos;re ready.</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">Your chat</p>
            <button
              type="button"
              onClick={() => void startNewChat()}
              disabled={busy || (online && !ready) || (!conversationId && messages.length === 0)}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/65 transition hover:border-emerald-400/40 disabled:opacity-40"
            >
              <RotateCcw className="size-3.5" aria-hidden /> Start a new chat
            </button>
          </div>

          <div aria-live="polite" aria-busy={busy} className="space-y-3 rounded-2xl border border-foreground/10 bg-surface p-3 sm:p-4">
            {messages.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-foreground/50">
                <Sparkles className="size-4" aria-hidden /> Ask a question to start your chat with {data.tutorName}.
              </p>
            ) : (
              messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <div
                    key={message.id}
                    className={`max-w-[88%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed sm:px-4 sm:py-3 ${
                      isUser ? "ml-auto bg-emerald-400/15 text-emerald-600" : "mr-auto bg-foreground/8 text-foreground/75"
                    }`}
                  >
                    <p className={`mb-1 text-[11px] font-semibold uppercase tracking-wide ${isUser ? "text-emerald-600/70" : "text-sky-600/70"}`}>
                      {isUser ? "You" : data.tutorName}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    {!isUser && message.sources && <LessonSources sources={message.sources} ageBand={data.ageBand} />}
                  </div>
                );
              })
            )}
            {busy && <p className="text-xs text-foreground/40">Your tutor is thinking…</p>}
          </div>

          <form onSubmit={send} className="space-y-2" suppressHydrationWarning>
            <label htmlFor="tutor-message" className="block text-xs font-semibold text-foreground/70">
              Ask {data.tutorName}
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="tutor-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type your question…"
                maxLength={2000}
                autoComplete="off"
                disabled={busy}
                aria-describedby="tutor-privacy-note"
                className="min-w-0 flex-1 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/60 disabled:opacity-50"
                suppressHydrationWarning
              />
              <button
                type="submit"
                disabled={!canSend}
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
                aria-label={`Send question to ${data.tutorName}`}
              >
                <Send className="size-4" aria-hidden />
              </button>
            </div>
            <p id="tutor-privacy-note" className="text-[11px] text-foreground/40">
              {online
                ? `${data.tutorName} only reads what you type here. No camera or microphone is used.`
                : "Offline answers use only lessons saved on this device. This chat stays on this device."}
            </p>
          </form>
        </div>
      )}
    </StudentCard>
  );
}
