"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bug, CheckCheck, HelpCircle, MessageCircle, Send, ShieldCheck, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { playStudentSound } from "@/lib/student/sound";

type Chat = {
  id: string;
  subject: string;
  status: string;
  updatedAt: string;
  expiresAt: string;
  unreadCount?: number;
  lastMessage?: { body: string; senderType: string; createdAt: string } | null;
};
type Msg = { id: string; senderType: "student" | "developer"; senderName: string; body: string; createdAt: string };

export function StudentSupportChat({ studentName }: { studentName: string }) {
  const { post } = useAuthFetch();
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [subject, setSubject] = useState("Help");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mounted, setMounted] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  async function refreshUnreadCount() {
    try {
      const res = await fetch("/api/student/support/unread-count", { credentials: "include", cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; count?: number } | null;
      if (data?.ok) setUnreadCount(Number(data.count ?? 0));
    } catch {
      // ignore
    }
  }

  async function loadChats() {
    const res = await fetch("/api/student/support/chats", { credentials: "include", cache: "no-store" });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; chats?: Chat[] } | null;
    if (data?.ok) setChats(data.chats ?? []);
  }

  async function loadMessages(chatId: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/student/support/chats/${chatId}/messages`, { credentials: "include", cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; messages?: Msg[] } | null;
      if (data?.ok) setMessages(data.messages ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = window.setInterval(() => { void refreshUnreadCount(); }, 60000);
    const kickoff = window.setTimeout(() => { void refreshUnreadCount(); }, 0);
    return () => { window.clearInterval(t); window.clearTimeout(kickoff); };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get("supportChat");
    if (!chatId) return;
    void (async () => {
      await Promise.resolve();
      setOpen(true);
      setActiveId(chatId);
      await loadMessages(chatId);
      await refreshUnreadCount();
      await loadChats();
    })();
    params.delete("supportChat");
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function openModal() {
    setOpen(true);
    void loadChats();
    void refreshUnreadCount();
  }

  function closeModal() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function selectChat(chatId: string) {
    playStudentSound("tap");
    setActiveId(chatId);
    void (async () => {
      await loadMessages(chatId);
      await refreshUnreadCount();
      await loadChats();
    })();
  }

  // Poll the open conversation so a developer reply appears without a reload.
  useEffect(() => {
    if (!open || !activeId) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void loadMessages(activeId);
      void refreshUnreadCount();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [open, activeId]);

  useEffect(() => {
    if (!open || !activeId) return;
    threadEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.length, activeId, open]);

  async function startChat() {
    if (!text.trim()) return;
    setSending(true);
    setNotice(null);
    const result = await post("/api/student/support/chats", { subject, message: text.trim() });
    setSending(false);
    if (!result.ok) {
      setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send.");
      return;
    }
    playStudentSound("success");
    const chatId = (result as { chatId?: string }).chatId;
    setText("");
    await loadChats();
    if (chatId) {
      setActiveId(chatId);
      await loadMessages(chatId);
    }
  }

  async function sendReply() {
    if (!text.trim() || !activeId) return;
    setSending(true);
    setNotice(null);
    const result = await post(`/api/student/support/chats/${activeId}/messages`, { body: text.trim() });
    setSending(false);
    if (!result.ok) {
      playStudentSound("error");
      setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send.");
      return;
    }
    playStudentSound("success");
    setText("");
    await loadMessages(activeId);
    await loadChats();
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-label="Open help and support"
        title="Help / Report"
        className="relative inline-flex size-9 items-center justify-center rounded-full border border-foreground/15 text-foreground/70 transition hover:bg-foreground/10 hover:text-foreground"
      >
        <MessageCircle className="size-4" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-primary-foreground ring-2 ring-background">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && mounted && createPortal(
        <div
          className="fixed inset-x-0 z-[80] overflow-y-auto bg-black/45 p-3 sm:p-4 backdrop-blur-[2px] top-[calc(var(--makenna-safe-top)+var(--header-height)+0.5rem)] bottom-[calc(var(--makenna-safe-bottom)+4.75rem)] md:bottom-0"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-label="Help and support"
        >
          <div className="flex min-h-full items-start justify-center sm:items-start">
          <div
            className="my-0 flex w-full max-w-lg max-h-[calc(100dvh-var(--makenna-safe-top)-var(--header-height)-var(--makenna-safe-bottom)-6rem)] flex-col overflow-hidden rounded-3xl border border-card-border bg-surface shadow-2xl md:max-h-[calc(100dvh-var(--makenna-safe-top)-var(--header-height)-2rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-card-border bg-surface px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                  <ShieldCheck className="size-4 text-emerald-500" aria-hidden /> Help &amp; support
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Real reply from the Makenna team, usually in your chat. Chats auto-delete after 3 days.</p>
              </div>
              <button type="button" onClick={closeModal} className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-card-border bg-card text-foreground hover:bg-surface" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
              {!activeId ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setSubject("Help")} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${subject === "Help" ? "bg-emerald-400/20 text-emerald-600 ring-1 ring-emerald-400/30" : "bg-card text-foreground"}`}><HelpCircle className="size-3.5" />Help</button>
                    <button type="button" onClick={() => setSubject("Report a problem")} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${subject === "Report a problem" ? "bg-rose-400/20 text-rose-600 ring-1 ring-rose-400/30" : "bg-card text-foreground"}`}><Bug className="size-3.5" />Report a problem</button>
                  </div>

                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={`Hi ${studentName}, type your message...`} className="w-full rounded-2xl border border-card-border bg-card px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-emerald-400/40" />

                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-muted-foreground">Replies appear here and as notifications.</p>
                    <button type="button" disabled={sending || !text.trim()} onClick={() => void startChat()} className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50 hover:bg-emerald-400">
                      <Send className="size-4" /> {sending ? "Sending..." : "Send"}
                    </button>
                  </div>
                  {notice && <p className="text-xs text-rose-600">{notice}</p>}

                  {chats.length > 0 && (
                    <div className="pt-2">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent chats (3 days)</p>
                      <div className="space-y-2">
                        {chats.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => selectChat(c.id)}
                            className={`w-full rounded-2xl border px-4 py-3 text-left transition hover:-translate-y-0.5 hover:bg-surface active:scale-[0.99] ${
                              (c.unreadCount ?? 0) > 0 ? "border-emerald-400/35 bg-emerald-400/[0.06]" : "border-card-border bg-card"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{c.subject}</p>
                              {(c.unreadCount ?? 0) > 0 && (
                                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold leading-4 text-white">
                                  {c.unreadCount}
                                </span>
                              )}
                              <span className="shrink-0 text-[10px] text-muted-foreground">
                                {new Date(c.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                              {c.lastMessage ? `${c.lastMessage.senderType === "developer" ? "Makenna: " : "You: "}${c.lastMessage.body}` : "Tap to open"}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <button type="button" onClick={() => { setActiveId(null); setMessages([]); void loadChats(); void refreshUnreadCount(); }} className="text-xs font-semibold text-emerald-600 hover:underline">← Back to chats</button>
                  <div className="max-h-[38vh] space-y-2 overflow-y-auto rounded-2xl border border-card-border bg-surface p-3" aria-live="polite">
                    {loading ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
                    ) : messages.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">No messages yet.</p>
                    ) : (
                      messages.map((m) => (
                        <div key={m.id} className={`flex ${m.senderType === "student" ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                              m.senderType === "student"
                                ? "rounded-br-md bg-linear-to-br from-emerald-500 to-teal-600 text-white"
                                : "rounded-bl-md border border-card-border bg-card text-foreground"
                            }`}
                          >
                            <p className={`text-[10px] font-semibold uppercase tracking-wide ${m.senderType === "student" ? "text-white/70" : "text-muted-foreground"}`}>
                              {m.senderType === "student" ? "You" : m.senderName}
                            </p>
                            <p className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                            <p className={`mt-1 text-[10px] ${m.senderType === "student" ? "text-white/60" : "text-muted-foreground/70"}`}>
                              {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={threadEndRef} />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value.slice(0, 2000))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void sendReply();
                          }
                        }}
                        rows={2}
                        placeholder="Type a message…"
                        aria-label="Message"
                        className="max-h-28 min-h-11 w-full resize-y rounded-xl border border-card-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-emerald-400/40"
                      />
                      <p className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><CheckCheck className="size-3 text-emerald-500" aria-hidden /> Enter to send</span>
                        <span className="tabular-nums">{text.length}/2000</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={sending || !text.trim()}
                      onClick={() => void sendReply()}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50"
                    >
                      <Send className="size-4" aria-hidden /> <span className="hidden sm:inline">{sending ? "Sending…" : "Send"}</span>
                    </button>
                  </div>
                  {notice && <p className="text-xs text-rose-600">{notice}</p>}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
