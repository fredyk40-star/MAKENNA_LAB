"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Alert, CheckboxField, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { evaluatePasswordStrength } from "@/lib/security/password-strength";

type Fields = Record<string, string>;

export function RegisterForm() {
  const { post, ready, csrfError } = useAuthFetch();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [guardianConfirmation, setGuardianConfirmation] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [errors, setErrors] = useState<Fields>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/register", {
        fullName,
        email,
        password,
        confirmPassword,
        acceptTerms,
        guardianConfirmation,
        privacyConsent,
      });
      if (data.ok) {
        setMessage(
          data.emailDelivered
            ? "Your parent account is ready. We sent a verification link to your email."
            : "Your parent account is ready. Open the verification page to continue in this environment.",
        );
        setPassword("");
        setConfirmPassword("");
      } else {
        setErrors(data.error?.fields ?? {});
        setMessage(data.error?.message ?? "Registration failed. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  const strengthColor =
    strength.score >= 4
      ? "bg-emerald-400"
      : strength.score >= 3
        ? "bg-lime-400"
        : strength.score >= 2
          ? "bg-amber-400"
          : "bg-rose-400";

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {message && <Alert tone={Object.keys(errors).length ? "error" : "success"}>{message}</Alert>}

      <Field label="Parent full name" htmlFor="fullName" error={errors.fullName}>
        <TextInput
          id="fullName"
          name="fullName"
          autoComplete="name"
          placeholder="e.g. Ama Mensah"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          required
        />
      </Field>

      <Field label="Parent email" htmlFor="email" error={errors.email}>
        <TextInput
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field label="Password" htmlFor="password" error={errors.password}>
        <TextInput
          id="password"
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
        <div className="space-y-2 rounded-xl border border-foreground/10 bg-black/20 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-foreground/60">Password strength</span>
            <span className="font-semibold text-foreground/85">{strength.label}</span>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2, 3].map((segment) => (
              <span
                key={segment}
                className={`h-1.5 flex-1 rounded-full ${segment <= strength.score ? strengthColor : "bg-foreground/10"}`}
              />
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-foreground/55">
            <li className={strength.checks.length ? "text-emerald-300" : ""}>12+ characters</li>
            <li className={strength.checks.mixedCase ? "text-emerald-300" : ""}>Upper &amp; lowercase</li>
            <li className={strength.checks.number ? "text-emerald-300" : ""}>A number</li>
            <li className={strength.checks.special ? "text-emerald-300" : ""}>A special character</li>
            <li className={strength.checks.longEnough ? "text-emerald-300" : ""}>16+ characters (bonus)</li>
            <li className={strength.checks.notCommon ? "text-emerald-300" : ""}>Not a common password</li>
          </ul>
        </div>
      )}

      <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword}>
        <TextInput
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
      </Field>

      <div className="space-y-3 rounded-xl border border-foreground/10 bg-black/20 p-4">
        <CheckboxField
          id="acceptTerms"
          checked={acceptTerms}
          onChange={setAcceptTerms}
          error={errors.acceptTerms}
        >
          I accept the <Link href="/terms" className="text-emerald-300 hover:underline">Terms of Service</Link>.
        </CheckboxField>
        <CheckboxField
          id="guardianConfirmation"
          checked={guardianConfirmation}
          onChange={setGuardianConfirmation}
          error={errors.guardianConfirmation}
        >
          I confirm that I am the parent or legal guardian of the child using MAKENNA LAB.
        </CheckboxField>
        <CheckboxField
          id="privacyConsent"
          checked={privacyConsent}
          onChange={setPrivacyConsent}
          error={errors.privacyConsent}
        >
          I give the required consent for processing my data and my child&apos;s learning data as described in the <Link href="/privacy" className="text-emerald-300 hover:underline">Privacy Policy</Link>.
        </CheckboxField>
      </div>

      <SubmitButton busy={busy} disabled={!ready}>
        Create parent account
      </SubmitButton>

      <p className="text-center text-sm text-foreground/55">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-emerald-300 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
