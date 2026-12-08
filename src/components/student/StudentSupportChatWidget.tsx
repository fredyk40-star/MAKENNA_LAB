"use client";

import { useState } from "react";
import { MessageCircle, Send, X, Bug, HelpCircle } from "lucide-react";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Chat = { id: string; subject: string; status: string; updatedAt: string; expiresAt: string };
type Msg = { id: string; senderType: "student" | "developer"; senderName: string; body: string; createdAt: string };

export function StudentSupportChatWidget({ studentName }: { studentName: string }) {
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

  async function loadChats() {
    const res = await fetch("/api/student/support/chats", { credentials: "include", cache: "no-store" });
    const data = await res.json().catch(() => null) as { ok?: boolean; chats?: Chat[] } | null;
    if (data?.ok) setChats(data.chats ?? []);
  }
  async function loadMessages(chatId: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/student/support/chats/${chatId}/messages`, { credentials: "include", cache: "no-store" });
      const data = await res.json().catch(() => null) as { ok?: boolean; messages?: Msg[] } | null;
      if (data?.ok) setMessages(data.messages ?? []);
    } finally { setLoading(false); }
  }

  function openWidget() {
    setOpen(true);
    void loadChats();
  }
  function closeWidget() {
    setOpen(false);
  }
  function selectChat(chatId: string) {
    setActiveId(chatId);
    void loadMessages(chatId);
  }

  async function startChat() {
    if (!text.trim()) return;
    setSending(true); setNotice(null);
    const result = await post("/api/student/support/chats", { subject, message: text.trim() });
    setSending(false);
    if (!result.ok) { setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send."); return; }
    const chatId = (result as { chatId?: string }).chatId;
    setText("");
    await loadChats();
    if (chatId) { setActiveId(chatId); await loadMessages(chatId); }
  }

  async function sendReply() {
    if (!text.trim() || !activeId) return;
    setSending(true); setNotice(null);
    const result = await post(`/api/student/support/chats/${activeId}/messages`, { body: text.trim() });
    setSending(false);
    if (!result.ok) { setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send."); return; }
    setText("");
    await loadMessages(activeId);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? closeWidget() : openWidget())}
        className="fixed bottom-24 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-400 md:bottom-6"
        aria-label="Open help chat"
      >
        {open ? <X className="size-4" /> : <MessageCircle className="size-4" />}
        <span className="hidden sm:inline">{open ? "Close" : "Help / Report"}</span>
      </button>

      {open && (
        <div className="fixed bottom-40 right-4 z-40 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-white/15 bg-[#0f1f35] shadow-2xl md:bottom-20">
          <div className="border-b border-white/10 px-4 py-3">
            <p className="text-sm font-semibold text-white">Message the developer</p>
            <p className="mt-0.5 text-xs text-white/55">Ask for help or report a problem. Chats auto-delete after 3 days.</p>
          </div>

          <div className="max-h-[60vh] overflow-y-auto p-3">
            {!activeId ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSubject("Help")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${subject==="Help"?"bg-emerald-400/20 text-emerald-100":"bg-white/10 text-white/70"}`}><HelpCircle className="size-3.5"/>Help</button>
                  <button type="button" onClick={() => setSubject("Report a problem")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${subject==="Report a problem"?"bg-rose-400/20 text-rose-100":"bg-white/10 text-white/70"}`}><Bug className="size-3.5"/>Report a problem</button>
                </div>
                <textarea value={text} onChange={(e)=>setText(e.target.value)} rows={4} placeholder={`Hi ${studentName}, type your message...`} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/30" />
                <button type="button" disabled={sending || !text.trim()} onClick={() => void startChat()} className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
                  <Send className="size-4" /> {sending ? "Sending..." : "Send"}
                </button>
                {notice && <p className="text-xs text-rose-200">{notice}</p>}

                {chats.length > 0 && (
                  <div className="pt-2">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/45">Recent chats (3 days)</p>
                    <div className="space-y-2">
                      {chats.map((c) => (
                        <button key={c.id} type="button" onClick={() => selectChat(c.id)} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left hover:bg-white/10">
                          <p className="truncate text-sm font-medium text-white">{c.subject}</p>
                          <p className="text-[11px] text-white/45">Expires {new Date(c.expiresAt).toLocaleString()}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <button type="button" onClick={() => { setActiveId(null); setMessages([]); void loadChats(); }} className="text-xs font-semibold text-emerald-300 hover:underline">← Back</button>
                <div className="space-y-2">
                  {loading ? <p className="text-sm text-white/50">Loading...</p> : messages.map((m) => (
                    <div key={m.id} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.senderType === "student" ? "ml-auto bg-emerald-500/20 text-emerald-50" : "bg-white/10 text-white/90"}`}>
                      <p className="text-[10px] uppercase tracking-wide opacity-60">{m.senderName}</p>
                      <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={text} onChange={(e)=>setText(e.target.value)} placeholder="Type a message..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/30" />
                  <button type="button" disabled={sending || !text.trim()} onClick={() => void sendReply()} className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">Send</button>
                </div>
                {notice && <p className="text-xs text-rose-200">{notice}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
