"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { useShake } from "@/hooks/use-shake";
import {
  clearLoginFieldError,
  loginFailureFeedback,
  type LoginFieldErrors,
} from "@/lib/auth/login-feedback";

export const MFA_CHALLENGE_KEY = "makenna_developer_mfa_challenge";

export function DeveloperLoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { shakeRef, shake } = useShake<HTMLFormElement>();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      const result = await post("/api/developer/login", { email, password });
      if (!result.ok) {
        const feedback = loginFailureFeedback(result.error, {
          fallback: "Sign-in failed. Check your details and try again.",
          fieldMap: { email: "email", password: "password" },
          primaryField: "password",
        });
        setError(feedback.summary);
        setFieldErrors(feedback.fields);
        if (feedback.shake) shake();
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
      router.push(`/developer/mfa?next=${encodeURIComponent(target)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={shakeRef}
      onSubmit={handleSubmit}
      className="space-y-5"
      noValidate
      suppressHydrationWarning
    >
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Developer email" htmlFor="developer-email" error={fieldErrors.email}>
        <TextInput
          id="developer-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => clearLoginFieldError(current, "email"));
          }}
          invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "developer-email-error" : undefined}
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="developer-password"
        hint="A valid code from your authenticator app is required next."
        error={fieldErrors.password}
      >
        <TextInput
          id="developer-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setFieldErrors((current) => clearLoginFieldError(current, "password"));
          }}
          invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "developer-password-error" : undefined}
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
