"use client";

import { useEffect, useRef, useState } from "react";
import { Bug, HelpCircle, MessageCircle, Send, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Chat = { id: string; subject: string; status: string; updatedAt: string; expiresAt: string };
type Msg = { id: string; senderType: "student" | "developer"; senderName: string; body: string; createdAt: string };

const POS_KEY = "makenna-support-fab-pos";
const DIM_KEY = "makenna-support-fab-dim";

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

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
  const [unreadCount, setUnreadCount] = useState(0);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [dim, setDim] = useState(() => {
    if (typeof window === "undefined") return false;
    try { return localStorage.getItem(DIM_KEY) === "1"; } catch { return false; }
  });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(POS_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof p.x === "number" && typeof p.y === "number") return { x: p.x, y: p.y };
      return null;
    } catch { return null; }
  });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!pos) return;
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(pos));
    } catch {
      // ignore
    }
  }, [pos]);

  useEffect(() => {
    try {
      localStorage.setItem(DIM_KEY, dim ? "1" : "0");
    } catch {
      // ignore
    }
  }, [dim]);

  async function refreshUnreadCount() {
    try {
      const res = await fetch("/api/student/support/unread-count", { credentials: "include", cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; count?: number } | null;
      if (data?.ok) setUnreadCount(Number(data.count ?? 0));
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const t = window.setInterval(() => { void refreshUnreadCount(); }, 60000);
    const kickoff = window.setTimeout(() => { void refreshUnreadCount(); }, 0);
    return () => { window.clearInterval(t); window.clearTimeout(kickoff); };
  }, []);

  useEffect(() => {
    const chatId = searchParams.get("supportChat");
    if (!chatId) return;
    void (async () => {
      await Promise.resolve();
      setOpen(true);
      setActiveId(chatId);
      await loadMessages(chatId);
      await refreshUnreadCount();
      await loadChats();
    })();
    const params = new URLSearchParams(searchParams.toString());
    params.delete("supportChat");
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function ensurePos() {
    if (pos || !btnRef.current) return pos;
    const r = btnRef.current.getBoundingClientRect();
    const next = { x: r.left, y: r.top };
    setPos(next);
    return next;
  }

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    const origin = pos ?? { x: r.left, y: r.top };
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: origin.x,
      originY: origin.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
    d.moved = true;
    setDragging(true);
    const w = btnRef.current?.offsetWidth ?? 140;
    const h = btnRef.current?.offsetHeight ?? 48;
    const maxX = window.innerWidth - w - 8;
    const maxY = window.innerHeight - h - 8;
    setPos({
      x: clamp(d.originX + dx, 8, Math.max(8, maxX)),
      y: clamp(d.originY + dy, 8, Math.max(8, maxY)),
    });
  }

  function onPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    window.setTimeout(() => setDragging(false), 0);
    if (!d.moved) {
      if (open) closeWidget();
      else openWidget();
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

  function openWidget() {
    setOpen(true);
    ensurePos();
    void loadChats();
    void refreshUnreadCount();
  }

  function closeWidget() {
    setOpen(false);
  }

  function selectChat(chatId: string) {
    setActiveId(chatId);
    void (async () => {
      await loadMessages(chatId);
      await refreshUnreadCount();
      await loadChats();
    })();
  }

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
      setNotice((result.error as { message?: string } | undefined)?.message ?? "Could not send.");
      return;
    }
    setText("");
    await loadMessages(activeId);
  }

  const resolvedPanelStyle: React.CSSProperties = (() => {
    if (!pos || typeof window === "undefined") return { right: 16, bottom: 96, width: "min(92vw, 24rem)" };
    const w = Math.min(384, window.innerWidth - 16);
    const h = 440;
    const left = clamp(pos.x, 8, window.innerWidth - w - 8);
    const spaceAbove = pos.y;
    const spaceBelow = window.innerHeight - pos.y;
    const top =
      spaceAbove > h + 16
        ? pos.y - h - 12
        : clamp(pos.y + 56, 8, window.innerHeight - h - 8);
    return {
      left,
      top,
      width: "min(92vw, 24rem)",
      maxHeight: Math.max(260, Math.min(h, (spaceAbove > spaceBelow ? spaceAbove : spaceBelow) - 24)),
    };
  })();

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto", touchAction: "none" } : { touchAction: "none" }}
        className={`fixed z-40 inline-flex select-none items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-400 ${!pos ? "bottom-24 right-4 md:bottom-6" : ""} ${dim && !open ? "opacity-35 hover:opacity-100" : "opacity-100"} ${dragging ? "cursor-grabbing scale-[1.02]" : "cursor-grab"}`}
        aria-label="Open help chat (drag to move)"
        title="Drag to move. Tap to open."
      >
        <span className="relative inline-flex">
          {open ? <X className="size-4" /> : <MessageCircle className="size-4" />}
          {!open && unreadCount > 0 && (
            <span className="absolute -right-2 -top-2 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-[#0f1f35]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        <span className="hidden sm:inline">{open ? "Close" : "Help / Report"}</span>
        {!open && unreadCount > 0 && <span className="sm:hidden inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      {open && (
        <div style={resolvedPanelStyle} className="fixed z-40 overflow-hidden rounded-2xl border border-white/15 bg-[#0f1f35] shadow-2xl">
          <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">Message the developer</p>
              <p className="mt-0.5 text-xs text-white/55">Ask for help or report a problem. Chats auto-delete after 3 days.</p>
            </div>
            <button
              type="button"
              onClick={() => setDim((v) => !v)}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${dim ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-100" : "border-white/15 bg-white/5 text-white/60"}`}
              title="Make floating button transparent when closed"
            >
              {dim ? "Dim: on" : "Dim"}
            </button>
          </div>

          <div className="max-h-[55vh] overflow-y-auto p-3">
            {!activeId ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSubject("Help")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${subject === "Help" ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-white/70"}`}><HelpCircle className="size-3.5" />Help</button>
                  <button type="button" onClick={() => setSubject("Report a problem")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${subject === "Report a problem" ? "bg-rose-400/20 text-rose-100" : "bg-white/10 text-white/70"}`}><Bug className="size-3.5" />Report a problem</button>
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={`Hi ${studentName}, type your message...`} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/30" />
                <p className="text-[11px] text-white/40">Tip: drag the Help button anywhere. Use Dim to make it transparent when closed.</p>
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
                <button type="button" onClick={() => { setActiveId(null); setMessages([]); void loadChats(); void refreshUnreadCount(); }} className="text-xs font-semibold text-emerald-300 hover:underline">← Back</button>
                <div className="space-y-2">
                  {loading ? <p className="text-sm text-white/50">Loading...</p> : messages.map((m) => (
                    <div key={m.id} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.senderType === "student" ? "ml-auto bg-emerald-500/20 text-emerald-50" : "bg-white/10 text-white/90"}`}>
                      <p className="text-[10px] uppercase tracking-wide opacity-60">{m.senderName}</p>
                      <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/30" />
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
