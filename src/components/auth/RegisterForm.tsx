"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Alert, CheckboxField, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { evaluatePasswordStrength } from "@/lib/security/password-strength";
import { reportMarketingEvent } from "@/lib/telemetry/client";

type Fields = Record<string, string>;
type RegistrationForm = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  guardianConfirmation: boolean;
  privacyConsent: boolean;
};

const STEPS = ["Your details", "Secure account", "Consent"];

function stepForField(field: string): number {
  if (field === "fullName" || field === "email") return 0;
  if (field === "password" || field === "confirmPassword") return 1;
  if (field === "acceptTerms" || field === "guardianConfirmation" || field === "privacyConsent") return 2;
  return 0;
}

export function RegisterForm() {
  const { post, ready, csrfError } = useAuthFetch();
  const [form, setForm] = useState<RegistrationForm>({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
    guardianConfirmation: false,
    privacyConsent: false,
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Fields>({});
  const [message, setMessage] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);

  function updateField<Key extends keyof RegistrationForm>(key: Key, value: RegistrationForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setMessage(null);
  }

  function validateStep(currentStep: number): boolean {
    const nextErrors: Fields = {};
    if (currentStep === 0) {
      if (form.fullName.trim().length < 2) {
        nextErrors.fullName = "Enter the parent's full name.";
      } else if (form.fullName.trim().length > 120) {
        nextErrors.fullName = "Full name must be 120 characters or fewer.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        nextErrors.email = "Enter a valid email address.";
      } else if (form.email.trim().length > 255) {
        nextErrors.email = "Email must be 255 characters or fewer.";
      }
    } else if (currentStep === 1) {
      if (!strength.valid) {
        nextErrors.password = "Use 12+ characters with uppercase, lowercase, a number, and a special character. Avoid common passwords.";
      } else if (form.password.length > 128) {
        nextErrors.password = "Password must be 128 characters or fewer.";
      }
      if (!form.confirmPassword) {
        nextErrors.confirmPassword = "Confirm the password.";
      } else if (form.password !== form.confirmPassword) {
        nextErrors.confirmPassword = "Passwords do not match.";
      }
    } else {
      if (!form.acceptTerms) nextErrors.acceptTerms = "You must accept the terms of service.";
      if (!form.guardianConfirmation) nextErrors.guardianConfirmation = "Confirm that you are the child's parent or legal guardian.";
      if (!form.privacyConsent) nextErrors.privacyConsent = "Privacy consent is required to create an account.";
    }

    setErrors((current) => {
      const kept = Object.fromEntries(
        Object.entries(current).filter(([field]) => stepForField(field) !== currentStep),
      );
      return { ...kept, ...nextErrors };
    });
    return Object.keys(nextErrors).length === 0;
  }

  function continueToNextStep() {
    setMessage(null);
    if (validateStep(step)) setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < STEPS.length - 1) {
      continueToNextStep();
      return;
    }
    if (!validateStep(step)) return;

    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/register", form);
      if (data.ok) {
        reportMarketingEvent("signup_complete", "parent_signup");
        setCompleted(true);
        setMessage(
          data.emailDelivered
            ? "Your parent account is ready. We sent a verification link to your email."
            : "Your parent account is ready, but we could not deliver the verification email. Use the verification page to request a new link.",
        );
        setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      } else {
        const serverErrors = data.error?.fields ?? {};
        setErrors(serverErrors);
        const firstInvalidField = Object.keys(serverErrors)[0];
        if (firstInvalidField) setStep(stepForField(firstInvalidField));
        else if (data.error?.code === "email_unavailable") setStep(0);
        setMessage(data.error?.message ?? "Registration failed. Please try again.");
      }
    } catch {
      setMessage("We could not reach the server. Check your connection and try again.");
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

  if (completed) {
    return (
      <div className="space-y-5" aria-live="polite">
        <Alert tone="success">{message}</Alert>
        <div className="rounded-2xl border border-foreground/10 bg-surface p-5 text-center">
          <p className="font-semibold text-foreground">One last step: verify your email.</p>
          <p className="mt-2 text-sm text-foreground/60">
            Check <span className="font-medium text-foreground/80">{form.email}</span> for the verification link to activate your account.
          </p>
          <Link
            href="/verify-email"
            className="ripple-button mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 text-sm font-semibold text-foreground"
          >
            Continue to email verification
          </Link>
        </div>
        <p className="text-center text-sm text-foreground/55">
          Already verified?{" "}
          <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {message && <Alert tone="error">{message}</Alert>}

      <div aria-label="Account setup progress" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {STEPS.map((label, index) => (
            <div key={label} className="flex min-w-0 items-center gap-2">
              <span
                aria-current={index === step ? "step" : undefined}
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  index <= step ? "bg-emerald-400 text-emerald-950" : "bg-foreground/10 text-foreground/45"
                }`}
              >
                {index + 1}
              </span>
              <span className={`hidden text-xs sm:inline ${index === step ? "font-semibold text-foreground" : "text-foreground/45"}`}>
                {label}
              </span>
            </div>
          ))}
          <span className="text-xs font-medium text-foreground/55 sm:hidden">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Account setup"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          className="h-1.5 overflow-hidden rounded-full bg-foreground/10"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-400 transition-[width] duration-300 ease-out"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <p className="text-xs text-foreground/50">
          {step === 0
            ? "Start with the parent or guardian account details."
            : step === 1
              ? "Choose a strong password to protect your family account."
              : "Confirm your role and review the privacy choices."}
        </p>
      </div>

      {step === 0 && (
        <div className="space-y-4 sm:space-y-5">
          <Field label="Parent full name" htmlFor="fullName" error={errors.fullName}>
            <TextInput
              id="fullName"
              name="fullName"
              autoComplete="name"
              placeholder="e.g. Ama Mensah"
              value={form.fullName}
              onChange={(event) => updateField("fullName", event.target.value)}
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
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              required
            />
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <Field label="Password" htmlFor="password" error={errors.password}>
            <TextInput
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 12 characters"
              value={form.password}
              onChange={(event) => updateField("password", event.target.value)}
              required
            />
          </Field>

          {form.password.length > 0 && (
            <div className="space-y-2 rounded-xl border border-foreground/10 bg-surface p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/60">Password strength</span>
                <span className="font-semibold text-foreground/85">{strength.label}</span>
              </div>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((segment) => (
                  <span
                    key={segment}
                    className={`h-1.5 flex-1 rounded-full ${segment < strength.score ? strengthColor : "bg-foreground/10"}`}
                  />
                ))}
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-foreground/55">
                <li className={strength.checks.length ? "text-emerald-600" : ""}>12+ characters</li>
                <li className={strength.checks.mixedCase ? "text-emerald-600" : ""}>Upper &amp; lowercase</li>
                <li className={strength.checks.number ? "text-emerald-600" : ""}>A number</li>
                <li className={strength.checks.special ? "text-emerald-600" : ""}>A special character</li>
                <li className={strength.checks.longEnough ? "text-emerald-600" : ""}>16+ characters (bonus)</li>
                <li className={strength.checks.notCommon ? "text-emerald-600" : ""}>Not a common password</li>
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
              value={form.confirmPassword}
              onChange={(event) => updateField("confirmPassword", event.target.value)}
              required
            />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3 rounded-xl border border-foreground/10 bg-surface p-4">
          <CheckboxField
            id="acceptTerms"
            checked={form.acceptTerms}
            onChange={(checked) => updateField("acceptTerms", checked)}
            error={errors.acceptTerms}
          >
            I accept the <Link href="/terms" className="text-emerald-600 hover:underline">Terms of Service</Link>.
          </CheckboxField>
          <CheckboxField
            id="guardianConfirmation"
            checked={form.guardianConfirmation}
            onChange={(checked) => updateField("guardianConfirmation", checked)}
            error={errors.guardianConfirmation}
          >
            I confirm that I am the parent or legal guardian of the child using MAKENNA LAB.
          </CheckboxField>
          <CheckboxField
            id="privacyConsent"
            checked={form.privacyConsent}
            onChange={(checked) => updateField("privacyConsent", checked)}
            error={errors.privacyConsent}
          >
            I give the required consent for processing my data and my child&apos;s learning data as described in the{" "}
            <Link href="/privacy" className="text-emerald-600 hover:underline">Privacy Policy</Link>.
          </CheckboxField>
        </div>
      )}

      <div className="flex gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              setStep((current) => Math.max(current - 1, 0));
            }}
            className="ripple-button min-h-12 flex-1 rounded-full border border-foreground/15 bg-foreground/5 px-5 text-sm font-semibold text-foreground/75 hover:bg-foreground/10"
          >
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={continueToNextStep}
            className="ripple-button min-h-12 flex-1 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/25"
          >
            Continue to {STEPS[step + 1]}
          </button>
        ) : (
          <SubmitButton busy={busy} disabled={!ready}>
            Create parent account
          </SubmitButton>
        )}
      </div>

      <p className="text-center text-sm text-foreground/55">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-emerald-600 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
