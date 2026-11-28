"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

export function LoginForm({ next }: { next?: string }) {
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
      const data = await post("/api/auth/login", { email, password });
      if (data.ok) {
        router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
        router.refresh();
      } else {
        setError(data.error?.message ?? "Invalid email or password.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Email" htmlFor="login-email">
        <TextInput
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field label="Password" htmlFor="login-password">
        <TextInput
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </Field>

      <div className="text-right">
        <Link href="/forgot-password" className="text-sm text-emerald-300 hover:underline">
          Forgot your password?
        </Link>
      </div>

      <SubmitButton busy={busy} disabled={!ready}>
        Sign in securely
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        New to MAKENNA LAB?{" "}
        <Link href="/register" className="font-semibold text-emerald-300 hover:underline">
          Create a parent account
        </Link>
      </p>
      <p className="text-center text-xs text-foreground/40">
        Haven&apos;t verified your email yet?{" "}
        <Link href="/verify-email" className="text-foreground/60 hover:underline">
          Verify now
        </Link>
      </p>
    </form>
  );
}
