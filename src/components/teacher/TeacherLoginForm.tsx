"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

export function TeacherLoginForm() {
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
      const result = await post("/api/teacher/login", { email, password });
      if (!result.ok) {
        setError(result.error?.message ?? "Sign-in failed. Check your details and try again.");
        return;
      }
      router.push("/teacher/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Teacher email" htmlFor="teacher-email">
        <TextInput
          id="teacher-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@school.edu.gh"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field label="Password" htmlFor="teacher-password" hint="Teacher accounts are created by a MAKENNA LAB administrator.">
        <TextInput
          id="teacher-password"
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
        Sign in to classroom
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Parent or learner?{" "}
        <Link href="/login" className="font-semibold text-emerald-300 hover:underline">
          Parent sign in
        </Link>
      </p>
    </form>
  );
}
