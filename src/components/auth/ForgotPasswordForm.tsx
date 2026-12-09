"use client";

import { useState } from "react";
import Link from "next/link";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

export function ForgotPasswordForm() {
  const { post, ready } = useAuthFetch();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/forgot-password", { email });
      if (data.ok) {
        setMessage(data.message as string);
      } else {
        setError(data.error?.message ?? "Could not send a reset link.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field
        label="Email"
        htmlFor="forgot-email"
        hint="We will only send a link if an account exists for this address."
      >
        <TextInput
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Send reset link
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
