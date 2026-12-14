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

export function StudentLoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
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
      const data = await post("/api/student/login", { username, pin });
      if (data.ok) {
        const serverRedirect =
          typeof data.redirect === "string" &&
          data.redirect.startsWith("/student") &&
          !data.redirect.startsWith("//")
            ? data.redirect
            : null;
        router.push(
          serverRedirect ??
            (next && next.startsWith("/student") && !next.startsWith("//")
              ? next
              : "/student/dashboard"),
        );
        router.refresh();
      } else {
        const feedback = loginFailureFeedback(data.error, {
          fallback: "That username or PIN did not match.",
          fieldMap: { username: "username", pin: "pin" },
          primaryField: "pin",
        });
        setError(feedback.summary);
        setFieldErrors(feedback.fields);
        if (feedback.shake) shake();
      }
    } catch {
      setError("Sign in failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={shakeRef}
      onSubmit={handleSubmit}
      className="space-y-4 sm:space-y-5"
      noValidate
      suppressHydrationWarning
    >
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <Field
        label="Username"
        htmlFor="student-username"
        hint="Use the username from your account. We generate one when you sign up."
        error={fieldErrors.username}
      >
        <TextInput
          id="student-username"
          name="username"
          autoComplete="username"
          placeholder="your-username"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            setFieldErrors((current) => clearLoginFieldError(current, "username"));
          }}
          invalid={Boolean(fieldErrors.username)}
          aria-describedby={fieldErrors.username ? "student-username-error" : undefined}
          required
        />
      </Field>

      <Field
        label="PIN"
        htmlFor="student-pin"
        hint="4 to 6 digits. Never share it with friends."
        error={fieldErrors.pin}
      >
        <TextInput
          id="student-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          placeholder="••••"
          maxLength={6}
          value={pin}
          onChange={(event) => {
            setPin(event.target.value.replace(/\D/g, ""));
            setFieldErrors((current) => clearLoginFieldError(current, "pin"));
          }}
          invalid={Boolean(fieldErrors.pin)}
          aria-describedby={fieldErrors.pin ? "student-pin-error" : undefined}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Start learning
      </SubmitButton>

      <div className="space-y-3 text-center text-sm text-foreground/55">
        <p>
          New here?{" "}
          <Link href="/student/signup" className="font-semibold text-emerald-600 hover:underline">
            Create your own student account
          </Link>
        </p>
        <p>
          Are you a parent?{" "}
          <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
            Go to the parent portal
          </Link>
        </p>
      </div>
    </form>
  );
}
