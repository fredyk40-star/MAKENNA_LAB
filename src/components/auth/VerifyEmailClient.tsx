"use client";

import { useEffect, useRef, useState } from "react";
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
  const [resent, setResent] = useState(false);
  const submitted = useRef(false);

  useEffect(() => {
    if (!token || !ready || submitted.current) return;
    submitted.current = true;
    post("/api/auth/verify-email", { token })
      .then((data) => {
        if (data.ok) {
          setStatus("verified");
          setMessage(data.message as string);
        } else {
          setStatus("error");
          setMessage(data.error?.message ?? "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Verification failed. Please try again.");
      });
  }, [token, ready, post]);

  async function handleResend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await post("/api/auth/resend-verification", { email });
    setResent(true);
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
          <SubmitButton busy={false} disabled={!ready}>
            Resend verification email
          </SubmitButton>
        </form>
        {resent && (
          <p className="mt-3 text-xs text-emerald-300">
            If the account needs verification, a new link has been sent.
          </p>
        )}
      </div>
    </div>
  );
}
