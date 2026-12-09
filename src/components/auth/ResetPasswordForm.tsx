"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { evaluatePasswordStrength } from "@/lib/security/password-strength";

export function ResetPasswordForm({ token }: { token: string | null }) {
  const { post, ready } = useAuthFetch();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/reset-password", {
        token,
        password,
        confirmPassword,
      });
      if (data.ok) {
        setDone(true);
        setMessage(data.message as string);
      } else {
        setError(data.error?.fields?.password ?? data.error?.message ?? "Could not reset the password.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return <Alert tone="error">This reset link is missing its token. Request a new one.</Alert>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {done ? (
        <Link href="/login" className="block text-center font-semibold text-emerald-600 hover:underline">
          Continue to sign in
        </Link>
      ) : (
        <>
          <Field label="New password" htmlFor="new-password">
            <TextInput
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 12 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
          {password.length > 0 && (
            <p className={`text-xs ${strength.valid ? "text-emerald-600" : "text-foreground/55"}`}>
              Strength: {strength.label}
            </p>
          )}
          <Field label="Confirm new password" htmlFor="confirm-new-password">
            <TextInput
              id="confirm-new-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </Field>
          <SubmitButton busy={busy} disabled={!ready}>
            Update password
          </SubmitButton>
        </>
      )}
    </form>
  );
}
