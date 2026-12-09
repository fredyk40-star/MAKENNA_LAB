"use client";

import { useState } from "react";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

/** Small resend form used on the verification page. */
export function StudentResendVerificationForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const { post, ready } = useAuthFetch();
  const [email, setEmail] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const data = await post("/api/student/signup/resend", { email });
      setNote({
        tone: data.ok ? "success" : "error",
        text: data.ok
          ? "If this email is waiting for verification, a new link has been sent."
          : data.error?.message ?? "Could not request a new link. Please try again.",
      });
    } catch {
      setNote({
        tone: "error",
        text: "We could not reach the server. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-foreground/10 bg-black/20 p-5">
      <h2 className="mb-3 text-sm font-semibold text-foreground/85">Need a new link?</h2>
      <form onSubmit={handleSubmit} className="space-y-4" suppressHydrationWarning>
        <Field label="Email you signed up with" htmlFor="student-resend-email">
          <TextInput
            id="student-resend-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <SubmitButton busy={busy} disabled={!ready || busy}>
          Resend verification email
        </SubmitButton>
      </form>
      {note && (
        <div className="mt-3">
          <Alert tone={note.tone}>{note.text}</Alert>
        </div>
      )}
    </div>
  );
}
