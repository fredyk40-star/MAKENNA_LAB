"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { MFA_CHALLENGE_KEY } from "@/components/developer/DeveloperLoginForm";

export function MfaVerifyForm({ next }: { next?: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(() =>
    typeof window !== "undefined" && !sessionStorage.getItem(MFA_CHALLENGE_KEY)
      ? "Your authentication challenge is missing. Sign in again to continue."
      : null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const challengeToken = sessionStorage.getItem(MFA_CHALLENGE_KEY);
    if (!challengeToken) {
      setError("Your authentication challenge is missing. Sign in again to continue.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await post("/api/auth/mfa/verify", { challengeToken, code });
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
      setError(result.error?.message ?? "That code was not accepted. Try again.");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="info">{notice}</Alert>}

      <Field
        label="Authenticator code"
        htmlFor="mfa-code"
        hint="Enter the current 6-digit code, or an unused 10-character recovery code."
      >
        <TextInput
          id="mfa-code"
          name="code"
          inputMode="text"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={10}
          value={code}
          onChange={(event) => setCode(event.target.value.trim().toUpperCase())}
          required
        />
      </Field>

      <SubmitButton busy={busy} disabled={!ready}>
        Verify and continue
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Need to start over?{" "}
        <Link href="/developer/login" className="font-semibold text-emerald-300 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
