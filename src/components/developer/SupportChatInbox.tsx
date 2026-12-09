"use client";

import { useState } from "react";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Chat = { id: string; childName: string; subject: string; status: string; updatedAt: string; expiresAt: string };
type Msg = { id: string; senderType: "student" | "developer"; senderName: string; body: string; createdAt: string };

export function SupportChatInbox({ initialChats }: { initialChats: Chat[] }) {
  const { post } = useAuthFetch();
  const [chats, setChats] = useState<Chat[]>(initialChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadChats() {
    const res = await fetch("/api/developer/support/chats", { credentials: "include", cache: "no-store" });
    const data = await res.json().catch(() => null) as { ok?: boolean; chats?: Chat[] } | null;
    if (data?.ok) setChats(data.chats ?? []);
  }
  async function loadMessages(id: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/developer/support/chats/${id}/messages`, { credentials: "include", cache: "no-store" });
      const data = await res.json().catch(() => null) as { ok?: boolean; messages?: Msg[] } | null;
      if (data?.ok) setMessages(data.messages ?? []);
    } finally { setLoading(false); }
  }
  function selectChat(id: string) {
    setActiveId(id);
    void loadMessages(id);
  }
  async function refresh() { await loadChats(); }

  async function send() {
    if (!activeId || !text.trim()) return;
    setNotice(null);
    const result = await post(`/api/developer/support/chats/${activeId}/messages`, { body: text.trim() });
    if (!result.ok) { setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send."); return; }
    setText("");
    await loadMessages(activeId);
    await loadChats();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Student chats (auto-expire in 3 days)</p>
          <button type="button" onClick={() => void refresh()} className="text-xs font-semibold text-emerald-600 hover:underline">Refresh</button>
        </div>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto">
          {chats.map((c) => (
            <button key={c.id} type="button" onClick={() => selectChat(c.id)} className={`w-full rounded-xl border px-3 py-2 text-left ${activeId===c.id?"border-emerald-400/30 bg-emerald-400/10":"border-foreground/10 bg-foreground/5 hover:bg-foreground/10"}`}>
              <p className="text-sm font-medium text-foreground">{c.childName}</p>
              <p className="truncate text-xs text-foreground/55">{c.subject}</p>
              <p className="mt-1 text-[11px] text-foreground/40">Expires {new Date(c.expiresAt).toLocaleString()}</p>
            </button>
          ))}
          {chats.length === 0 && <p className="text-sm text-foreground/45">No student chats.</p>}
        </div>
      </div>
      <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
        {!activeId ? <p className="text-sm text-foreground/50">Select a chat to reply.</p> : (
          <div className="space-y-3">
            <div className="max-h-[50vh] space-y-2 overflow-y-auto">
              {loading ? <p className="text-sm text-foreground/50">Loading...</p> : messages.map((m) => (
                <div key={m.id} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.senderType === "developer" ? "ml-auto bg-emerald-500/15 text-foreground" : "bg-foreground/10 text-foreground/90"}`}>
                  <p className="text-[10px] uppercase tracking-wide opacity-60">{m.senderName}</p>
                  <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-[10px] opacity-40">{new Date(m.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={text} onChange={(e)=>setText(e.target.value)} placeholder="Reply to student..." className="min-w-0 flex-1 rounded-xl border border-foreground/15 bg-background/40 px-3 py-2 text-sm text-foreground outline-none" />
              <button type="button" onClick={() => void send()} disabled={!text.trim()} className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Send</button>
            </div>
            {notice && <p className="text-xs text-rose-600">{notice}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
