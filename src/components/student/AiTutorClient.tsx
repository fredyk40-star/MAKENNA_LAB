"use client";

import { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { AiConversationDto, AiMessageDto, StudentAiTutorData } from "@/lib/student/dto";

export function AiTutorClient({ data }: { data: StudentAiTutorData }) {
  const { post, ready } = useAuthFetch();
  const [messages, setMessages] = useState<AiMessageDto[]>(data.conversation?.messages ?? []);
  const [conversationId, setConversationId] = useState<string | undefined>(data.conversation?.id);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || busy) return;

    setInput("");
    setError(null);
    setBusy(true);
    setMessages((current) => [
      ...current,
      { id: `local-${Date.now()}`, role: "user", content: message, createdAt: new Date().toISOString() },
    ]);

    try {
      const response = await post("/api/student/ai-tutor", {
        message,
        ...(conversationId ? { conversationId } : {}),
      });
      if (!response.ok) {
        setError(response.error?.message ?? "The tutor could not answer right now.");
        return;
      }
      const conversation = response.conversation as AiConversationDto;
      setConversationId(conversation.id);
      setMessages(conversation.messages);
    } finally {
      setBusy(false);
    }
  }

  return (
    <StudentCard
      title="Your AI Tutor"
      description="Ask about a lesson, a tricky question or a new idea."
      icon={Bot}
      tone="emerald"
      action={
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/55">
          {data.modelName ?? "No model configured"}
        </span>
      }
    >
      {!data.available ? (
        <Alert tone="error">
          The AI Tutor is not available yet. Your parent can enable it and configure an AI model in the parent portal.
        </Alert>
      ) : (
        <>
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
          <div aria-live="polite" className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
            {messages.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-white/50">
                <Sparkles className="size-4" aria-hidden /> Say hello and ask your first question.
              </p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    message.role === "user"
                      ? "ml-auto bg-emerald-400/15 text-emerald-50"
                      : "bg-white/8 text-white/75"
                  }`}
                >
                  {message.content}
                </div>
              ))
            )}
            {busy && <p className="text-xs text-white/40">Your tutor is thinking…</p>}
          </div>

          <form onSubmit={send} className="mt-4 flex gap-2" suppressHydrationWarning>
            <label htmlFor="tutor-message" className="sr-only">Your question</label>
            <input
              id="tutor-message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your question…"
              maxLength={2000}
              className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-emerald-400/60"
              suppressHydrationWarning
            />
            <button
              type="submit"
              disabled={busy || !ready || !input.trim()}
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 text-white transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
              aria-label="Send question"
            >
              <Send className="size-4" aria-hidden />
            </button>
          </form>
        </>
      )}
    </StudentCard>
  );
}
