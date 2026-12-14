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

export function TeacherLoginForm() {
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
      const result = await post("/api/teacher/login", { email, password });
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
      router.push("/teacher/dashboard");
      router.refresh();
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

      <Field label="Teacher email" htmlFor="teacher-email" error={fieldErrors.email}>
        <TextInput
          id="teacher-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@school.edu.gh"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => clearLoginFieldError(current, "email"));
          }}
          invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "teacher-email-error" : undefined}
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="teacher-password"
        hint="Teacher accounts are created by a MAKENNA LAB administrator."
        error={fieldErrors.password}
      >
        <TextInput
          id="teacher-password"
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
          aria-describedby={fieldErrors.password ? "teacher-password-error" : undefined}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Sign in to classroom
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Parent or learner?{" "}
        <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
          Parent sign in
        </Link>
      </p>
    </form>
  );
}
