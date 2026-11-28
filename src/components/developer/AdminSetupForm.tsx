"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type SetupMaterial = {
  secret: string;
  otpUri: string;
  recoveryCodes: string[];
  challengeToken: string;
};

export function AdminSetupForm({ setupToken }: { setupToken: string }) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [material, setMaterial] = useState<SetupMaterial | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Remove the one-time token from the URL without navigating. A router
    // replace re-renders the server component with no token and unmounts this
    // form before the administrator can use it.
    window.history.replaceState(window.history.state, "", "/admin-setup");
  }, []);

  async function start(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFields({});
    setBusy(true);
    try {
      const result = await post("/api/auth/admin-setup/start", {
        token: setupToken,
        password,
        confirmPassword,
      });
      if (!result.ok) {
        setFields((result.error?.fields ?? {}) as Record<string, string>);
        setError(result.error?.message ?? "Unable to start setup. Request a new link if it expired.");
        return;
      }
      setMaterial({
        secret: String(result.secret ?? ""),
        otpUri: String(result.otpUri ?? ""),
        recoveryCodes: Array.isArray(result.recoveryCodes) ? result.recoveryCodes.map(String) : [],
        challengeToken: String(result.challengeToken ?? ""),
      });
      setPassword("");
      setConfirmPassword("");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!material) return;
    setError(null);
    setBusy(true);
    try {
      const result = await post("/api/auth/admin-setup/confirm", {
        challengeToken: material.challengeToken,
        code,
      });
      if (!result.ok) {
        setFields((result.error?.fields ?? {}) as Record<string, string>);
        setError(result.error?.message ?? "That authenticator code was not accepted.");
        return;
      }
      setMaterial(null);
      router.push("/developer/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (material) {
    return (
      <div className="space-y-5" suppressHydrationWarning>
        <Alert tone="info">
          Add this account to your authenticator app now, then enter the current code to finish enrolment.
          This secret and these recovery codes are shown only once.
        </Alert>
        <div className="rounded-2xl border border-foreground/15 bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Authenticator secret</p>
          <p className="mt-2 break-all font-mono text-sm text-emerald-200">{material.secret}</p>
          {material.otpUri && (
            <a
              href={material.otpUri}
              className="mt-2 inline-block break-all text-xs text-emerald-300 underline"
            >
              Open enrolment link
            </a>
          )}
        </div>
        <div className="rounded-2xl border border-foreground/15 bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Recovery codes</p>
          <div className="mt-2 grid gap-2 font-mono text-sm text-foreground/85 sm:grid-cols-2">
            {material.recoveryCodes.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <form onSubmit={confirm} className="space-y-5" noValidate>
          <Field label="Current authenticator code" htmlFor="setup-code" error={fields.code}>
            <TextInput
              id="setup-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              required
            />
          </Field>
          <SubmitButton busy={busy} disabled={!ready}>Finish setup</SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={start} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <Field
        label="New password"
        htmlFor="setup-password"
        error={fields.password}
        hint="Use a long, unique password. It will be checked against known breaches."
      >
        <TextInput
          id="setup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </Field>
      <Field label="Confirm password" htmlFor="setup-confirm" error={fields.confirmPassword}>
        <TextInput
          id="setup-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
      </Field>
      <SubmitButton busy={busy} disabled={!ready}>Create password and continue</SubmitButton>
    </form>
  );
}
