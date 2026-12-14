"use client";

import { useEffect, useRef, useState } from "react";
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
import { MFA_CHALLENGE_KEY } from "@/components/developer/DeveloperLoginForm";

const AUTO_VERIFY_DELAY_MS = 250;

export function MfaVerifyForm({ next }: { next?: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(() =>
    typeof window !== "undefined" && !sessionStorage.getItem(MFA_CHALLENGE_KEY)
      ? "Your authentication challenge is missing. Sign in again to continue."
      : null,
  );
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const verifyingRef = useRef(false);
  const autoVerifyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { shakeRef, shake } = useShake<HTMLFormElement>();

  function clearAutoVerify() {
    if (autoVerifyRef.current) {
      clearTimeout(autoVerifyRef.current);
      autoVerifyRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (autoVerifyRef.current) clearTimeout(autoVerifyRef.current);
    };
  }, []);

  async function verifyCode(value: string) {
    if (verifyingRef.current) return;
    const submittedCode = value.trim().toUpperCase();
    const challengeToken = sessionStorage.getItem(MFA_CHALLENGE_KEY);
    if (!challengeToken) {
      setError("Your authentication challenge is missing. Sign in again to continue.");
      return;
    }
    if (!submittedCode) {
      setError(null);
      setFieldErrors({ code: "Enter your authenticator code." });
      shake();
      return;
    }

    verifyingRef.current = true;
    setError(null);
    setFieldErrors({});
    setNotice(null);
    setBusy(true);
    try {
      const result = await post("/api/auth/mfa/verify", { challengeToken, code: submittedCode });
      if (result.ok) {
        sessionStorage.removeItem(MFA_CHALLENGE_KEY);
        const target =
          next && next.startsWith("/developer") && !next.startsWith("//")
            ? next
            : "/developer/dashboard";
        router.push(target);
        router.refresh();
        return;
      }
      if (result.usedRecoveryCode === true) {
        setNotice("Recovery code accepted. Generate new codes from settings if you have not already.");
      }
      const feedback = loginFailureFeedback(result.error, {
        fallback: "That code was not accepted. Try again.",
        fieldMap: { code: "code" },
        primaryField: "code",
      });
      setError(feedback.summary);
      setFieldErrors(feedback.fields);
      if (feedback.shake) shake();
      setCode("");
    } finally {
      verifyingRef.current = false;
      setBusy(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearAutoVerify();
    await verifyCode(code);
  }

  function handleCodeChange(event: React.ChangeEvent<HTMLInputElement>) {
    const value = event.target.value.trim().toUpperCase();
    clearAutoVerify();
    setCode(value);
    setFieldErrors((current) => clearLoginFieldError(current, "code"));

    // A complete 6-digit authenticator code verifies automatically. The short
    // delay lets someone paste or continue typing a 10-character recovery code.
    if (/^\d{6}$/.test(value) && !verifyingRef.current && ready) {
      autoVerifyRef.current = setTimeout(() => {
        autoVerifyRef.current = null;
        void verifyCode(value);
      }, AUTO_VERIFY_DELAY_MS);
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
      {notice && <Alert tone="info">{notice}</Alert>}

      <Field
        label="Authenticator code"
        htmlFor="mfa-code"
        hint="A complete 6-digit code verifies automatically, or enter an unused 10-character recovery code."
        error={fieldErrors.code}
      >
        <TextInput
          id="mfa-code"
          name="code"
          inputMode="text"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={10}
          value={code}
          onChange={handleCodeChange}
          invalid={Boolean(fieldErrors.code)}
          aria-describedby={fieldErrors.code ? "mfa-code-error" : undefined}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Verify and continue
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Need to start over?{" "}
        <Link href="/developer/login" className="font-semibold text-emerald-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
