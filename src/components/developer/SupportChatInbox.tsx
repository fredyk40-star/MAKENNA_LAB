"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCheck,
  Clock3,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { avatarLook } from "@/lib/parent/format";
import { playSound } from "@/lib/pwa/sound";

type ChildProfile = {
  firstName: string;
  lastName: string | null;
  username: string | null;
  schoolClass: string | null;
  ageGroupCode: string | null;
  avatarId: string | null;
  parentName: string | null;
};

type Chat = {
  id: string;
  childName: string;
  subject: string;
  status: string;
  updatedAt: string;
  expiresAt: string;
  unreadCount: number;
  childProfile: ChildProfile | null;
  lastMessage: { body: string; senderType: string; senderName: string; createdAt: string } | null;
};

type Msg = { id: string; senderType: "student" | "developer"; senderName: string; body: string; createdAt: string };

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function chatName(chat: Chat): string {
  if (chat.childProfile) {
    return [chat.childProfile.firstName, chat.childProfile.lastName].filter(Boolean).join(" ");
  }
  return chat.childName || "Student";
}

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function SupportChatInbox({ initialChats }: { initialChats: Chat[] }) {
  const { post } = useAuthFetch();
  const [chats, setChats] = useState<Chat[]>(initialChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const threadEndRef = useRef<HTMLDivElement>(null);

  const activeChat = chats.find((chat) => chat.id === activeId) ?? null;
  const unreadChats = chats.filter((chat) => chat.unreadCount > 0).length;

  const visibleChats = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return chats
      .filter((chat) => (filter === "unread" ? chat.unreadCount > 0 : true))
      .filter((chat) => {
        if (!needle) return true;
        return (
          chatName(chat).toLowerCase().includes(needle) ||
          chat.subject.toLowerCase().includes(needle) ||
          (chat.lastMessage?.body ?? "").toLowerCase().includes(needle) ||
          (chat.childProfile?.username ?? "").toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => Number(b.unreadCount > 0) - Number(a.unreadCount > 0) || b.updatedAt.localeCompare(a.updatedAt));
  }, [chats, filter, query]);

  const loadChats = useCallback(async () => {
    const res = await fetch("/api/developer/support/chats", { credentials: "include", cache: "no-store" });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; chats?: Chat[] } | null;
    if (data?.ok) setChats(data.chats ?? []);
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/developer/support/chats/${id}/messages`, { credentials: "include", cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; messages?: Msg[] } | null;
      if (data?.ok) setMessages(data.messages ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  const selectChat = useCallback(
    (id: string) => {
      playSound("tap");
      setActiveId(id);
      setNotice(null);
      setMessages([]);
      void loadMessages(id);
      // Opening the conversation marks it read on the server; refresh previews.
      void loadChats();
      window.dispatchEvent(new Event("makenna:support-read"));
    },
    [loadChats, loadMessages],
  );

  async function refresh() {
    setRefreshing(true);
    await Promise.all([loadChats(), activeId ? loadMessages(activeId) : Promise.resolve()]);
    setRefreshing(false);
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void loadChats();
      if (activeId) void loadMessages(activeId);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [activeId, loadChats, loadMessages]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.length, activeId]);

  async function send() {
    if (!activeId || !text.trim() || sending) return;
    setSending(true);
    setNotice(null);
    const result = await post(`/api/developer/support/chats/${activeId}/messages`, { body: text.trim() });
    setSending(false);
    if (!result.ok) {
      setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send the reply.");
      playSound("error");
      return;
    }
    playSound("success");
    setText("");
    await loadMessages(activeId);
    await loadChats();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className={`min-w-0 ${activeId ? "hidden lg:block" : ""}`}>
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search student, subject or message…"
                aria-label="Search conversations"
                className="min-h-10 w-full rounded-xl border border-foreground/12 bg-card pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-emerald-400/50"
              />
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              aria-label="Refresh conversations"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/12 text-foreground/60 transition hover:bg-foreground/10 hover:text-foreground active:scale-90"
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
            </button>
          </div>

          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                filter === "all" ? "bg-emerald-400/15 text-emerald-600 ring-1 ring-emerald-400/30" : "text-foreground/55 hover:bg-foreground/10"
              }`}
            >
              All <span className="tabular-nums text-[10px] opacity-70">{chats.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                filter === "unread" ? "bg-rose-400/15 text-rose-600 ring-1 ring-rose-400/30" : "text-foreground/55 hover:bg-foreground/10"
              }`}
            >
              Unread <span className="tabular-nums text-[10px] opacity-70">{unreadChats}</span>
            </button>
          </div>

          <ul className="mt-3 max-h-[62vh] space-y-1.5 overflow-y-auto pr-0.5">
            {visibleChats.map((chat) => {
              const profile = chat.childProfile;
              const look = avatarLook(profile?.avatarId ?? "emerald");
              const active = chat.id === activeId;
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => selectChat(chat.id)}
                    aria-current={active ? "true" : undefined}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-emerald-400/35 bg-emerald-400/10"
                        : chat.unreadCount > 0
                          ? "border-rose-400/20 bg-rose-400/[0.04] hover:bg-rose-400/10"
                          : "border-foreground/10 bg-foreground/5 hover:bg-foreground/10"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-lg ring-2 ${look.gradient} ${look.ring}`} aria-hidden>
                        {look.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">{chatName(chat)}</p>
                          <span className="shrink-0 text-[10px] text-foreground/40">{relativeTime(chat.updatedAt)}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="truncate text-[11px] font-medium text-emerald-600/90">{chat.subject}</p>
                          {chat.unreadCount > 0 && (
                            <span className="ml-auto inline-flex min-w-[18px] shrink-0 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white">
                              {chat.unreadCount > 9 ? "9+" : chat.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-snug text-foreground/50">
                          {chat.lastMessage
                            ? `${chat.lastMessage.senderType === "developer" ? "You: " : ""}${chat.lastMessage.body}`
                            : "No messages yet."}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-foreground/35">
                          {profile?.schoolClass && <span>{profile.schoolClass}</span>}
                          {profile?.schoolClass && profile?.username && <span aria-hidden>·</span>}
                          {profile?.username && <span>@{profile.username}</span>}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
            {visibleChats.length === 0 && (
              <li className="rounded-xl border border-dashed border-foreground/15 p-4 text-center text-sm text-foreground/45 sm:p-6">
                {query ? "No conversations match your search." : filter === "unread" ? "No unread conversations. All caught up." : "No student chats yet."}
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className={`min-w-0 ${activeId ? "" : "hidden lg:block"}`}>
        <div className="flex h-full min-h-[420px] flex-col rounded-2xl border border-foreground/10 bg-foreground/[0.03]">
          {!activeChat ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center sm:p-8">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-emerald-400/10 text-emerald-600">
                <MessageCircle className="size-7" aria-hidden />
              </span>
              <p className="text-sm font-semibold text-foreground">Select a conversation</p>
              <p className="max-w-sm text-xs leading-relaxed text-foreground/50">
                Each card shows who wrote in, their class and the latest message — so you can triage the whole inbox at a glance.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3 border-b border-foreground/10 p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(null);
                    setMessages([]);
                  }}
                  aria-label="Back to conversations"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-foreground/12 text-foreground/60 transition hover:bg-foreground/10 active:scale-90 lg:hidden"
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                {(() => {
                  const look = avatarLook(activeChat.childProfile?.avatarId ?? "emerald");
                  return (
                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-xl ring-2 ${look.gradient} ${look.ring}`} aria-hidden>
                      {look.emoji}
                    </span>
                  );
                })()}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-foreground">{chatName(activeChat)}</p>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                      <ShieldCheck className="size-3" aria-hidden /> {activeChat.status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-foreground/55">{activeChat.subject}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-foreground/40">
                    {activeChat.childProfile?.schoolClass && (
                      <span className="inline-flex items-center gap-1"><UserRound className="size-3" aria-hidden />{activeChat.childProfile.schoolClass}</span>
                    )}
                    {activeChat.childProfile?.username && <span>@{activeChat.childProfile.username}</span>}
                    {activeChat.childProfile?.parentName && <span>Parent: {activeChat.childProfile.parentName}</span>}
                    <span className="inline-flex items-center gap-1"><Clock3 className="size-3" aria-hidden />expires {new Date(activeChat.expiresAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  aria-label="Refresh conversation"
                  className="hidden size-9 shrink-0 items-center justify-center rounded-full border border-foreground/12 text-foreground/60 transition hover:bg-foreground/10 sm:inline-flex"
                >
                  <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4" aria-live="polite">
                {loading && messages.length === 0 ? (
                  <p className="flex items-center justify-center gap-2 py-10 text-sm text-foreground/45">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Loading messages…
                  </p>
                ) : messages.length === 0 ? (
                  <p className="py-10 text-center text-sm text-foreground/45">No messages yet.</p>
                ) : (
                  messages.map((message, i) => {
                    const mine = message.senderType === "developer";
                    const showSender = i === 0 || messages[i - 1]?.senderType !== message.senderType;
                    return (
                      <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:max-w-[78%] ${
                            mine
                              ? "rounded-br-md bg-linear-to-br from-emerald-500 to-teal-600 text-white"
                              : "rounded-bl-md border border-foreground/10 bg-card text-foreground"
                          }`}
                        >
                          {showSender && (
                            <p className={`text-[10px] font-semibold uppercase tracking-wide ${mine ? "text-white/70" : "text-foreground/45"}`}>
                              {mine ? "You" : message.senderName}
                            </p>
                          )}
                          <p className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">{message.body}</p>
                          <p className={`mt-1 text-[10px] ${mine ? "text-white/60" : "text-foreground/35"}`}>{clockTime(message.createdAt)}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              <div className="border-t border-foreground/10 p-3 sm:p-4">
                {notice && <p className="mb-2 text-xs text-rose-600" role="alert">{notice}</p>}
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <textarea
                      value={text}
                      onChange={(event) => setText(event.target.value.slice(0, 2000))}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void send();
                        }
                      }}
                      rows={2}
                      placeholder={`Reply to ${chatName(activeChat)}…`}
                      aria-label="Reply to student"
                      className="max-h-32 min-h-11 w-full resize-y rounded-xl border border-foreground/12 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-emerald-400/50"
                    />
                    <p className="mt-1 flex items-center justify-between text-[10px] text-foreground/35">
                      <span>Enter to send · Shift + Enter for a new line</span>
                      <span className="tabular-nums">{text.length}/2000</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={sending || !text.trim()}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white transition hover:bg-emerald-400 active:scale-95 disabled:opacity-40"
                  >
                    {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                    <span className="hidden sm:inline">{sending ? "Sending" : "Send"}</span>
                  </button>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[10px] text-foreground/35">
                  <CheckCheck className="size-3.5 text-emerald-600" aria-hidden />
                  Replies arrive in the student&apos;s app and as a notification.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
