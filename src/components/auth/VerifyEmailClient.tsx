"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

export function VerifyEmailClient({ token }: { token: string | null }) {
  const { post, ready } = useAuthFetch();
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessage, setResendMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const submitted = useRef(false);

  const verifyLink = useCallback(async () => {
    if (!token || !ready || submitted.current) return;
    submitted.current = true;
    setStatus("verifying");
    setMessage(null);
    try {
      const data = await post("/api/auth/verify-email", { token });
      if (data.ok) {
        setStatus("verified");
        setMessage(typeof data.message === "string" ? data.message : "Email verified. You can now sign in.");
      } else {
        setStatus("error");
        setMessage(data.error?.message ?? "Verification failed.");
      }
    } catch {
      setStatus("error");
      setMessage("We could not verify your email right now. Check your connection and try again.");
    } finally {
      submitted.current = false;
    }
  }, [post, ready, token]);

  useEffect(() => {
    queueMicrotask(() => void verifyLink());
  }, [verifyLink]);

  async function handleResend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resendBusy) return;
    setResendBusy(true);
    setResendMessage(null);
    try {
      const result = await post("/api/auth/resend-verification", { email });
      if (!result.ok) {
        setResendMessage({
          tone: "error",
          text: result.error?.message ?? "We could not request a verification email. Please try again.",
        });
        return;
      }
      setResendMessage({
        tone: "success",
        text: typeof result.message === "string"
          ? result.message
          : "If the account needs verification, a new link has been sent.",
      });
    } catch {
      setResendMessage({
        tone: "error",
        text: "We could not reach the server. Check your connection and try again.",
      });
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {status === "verifying" && <Alert tone="info">Verifying your email address…</Alert>}
      {status === "verified" && (
        <>
          <Alert tone="success">{message ?? "Email verified."}</Alert>
          <Link
            href="/login"
            className="block rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-center text-sm font-semibold text-foreground"
          >
            Continue to sign in
          </Link>
        </>
      )}
      {status === "error" && <Alert tone="error">{message ?? "Verification failed."}</Alert>}
      {status === "error" && token && (
        <button
          type="button"
          onClick={() => void verifyLink()}
          disabled={!ready}
          className="w-full rounded-full border border-foreground/15 px-6 py-3 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/5 disabled:opacity-50"
        >
          Try verification again
        </button>
      )}
      {status === "idle" && !token && (
        <Alert tone="info">Open the link from your verification email, or request a new one below.</Alert>
      )}

      <div className="rounded-xl border border-foreground/10 bg-black/20 p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground/85">Need a new verification link?</h2>
        <form onSubmit={handleResend} className="space-y-4" suppressHydrationWarning>
          <Field label="Account email" htmlFor="resend-email">
            <TextInput
              id="resend-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <SubmitButton busy={resendBusy} disabled={!ready || resendBusy}>
            {resendBusy ? "Requesting…" : "Resend verification email"}
          </SubmitButton>
        </form>
        {resendMessage && (
          <div className="mt-3">
            <Alert tone={resendMessage.tone}>{resendMessage.text}</Alert>
          </div>
        )}
      </div>
    </div>
  );
}
