"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

export const MFA_CHALLENGE_KEY = "makenna_developer_mfa_challenge";

export function DeveloperLoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await post("/api/developer/login", { email, password });
      if (!result.ok) {
        setError(result.error?.message ?? "Sign-in failed. Check your details and try again.");
        return;
      }
      const challenge = result.challengeToken;
      if (typeof challenge !== "string") {
        setError("The authentication challenge was not returned. Try again.");
        return;
      }
      sessionStorage.setItem(MFA_CHALLENGE_KEY, challenge);
      const target =
        next && next.startsWith("/developer") && !next.startsWith("//")
          ? next
          : "/developer/dashboard";
      router.push(`/mfa?next=${encodeURIComponent(target)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Developer email" htmlFor="developer-email">
        <TextInput
          id="developer-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field label="Password" htmlFor="developer-password" hint="A valid code from your authenticator app is required next.">
        <TextInput
          id="developer-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Continue to MFA
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Looking for the parent portal?{" "}
        <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
          Parent sign in
        </Link>
      </p>
    </form>
  );
}
