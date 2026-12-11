"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import {
  Alert,
  CheckboxField,
  Field,
  SubmitButton,
  TextInput,
  inputClass,
} from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { LANGUAGE_OPTIONS } from "@/lib/learning/language";
import { avatarLook } from "@/lib/parent/format";
import { ageFromDateOfBirthInput, normalizeDateOfBirth } from "@/lib/student-signup/date";
import { AVATAR_IDS, LEARNING_INTERESTS } from "@/lib/validation/parent";
import type { SignupClassOption } from "@/services/student-signup-options";

type Fields = Record<string, string>;

type SignupFormState = {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string;
  schoolClass: string;
  schoolClassId: string;
  teacherClassId: string;
  teacherClassName: string;
  learningLanguage: string;
  learningInterests: string[];
  avatarId: string;
  pin: string;
  confirmPin: string;
  consent: boolean;
};

const STEPS = ["About you", "Your learning", "PIN and consent"];

function stepForField(field: string): number {
  if (["firstName", "lastName", "email", "dateOfBirth", "schoolClass"].includes(field)) return 0;
  if (
    ["teacherClassId", "teacherClassName", "learningLanguage", "learningInterests", "avatarId"].includes(field)
  ) {
    return 1;
  }
  return 2;
}

export function StudentSignupForm({
  classes,
  teacherClasses,
  referralCode,
}: {
  classes: SignupClassOption[];
  teacherClasses: SignupClassOption[];
  referralCode?: string | null;
}) {
  const { post, ready, csrfError } = useAuthFetch();
  const [form, setForm] = useState<SignupFormState>({
    firstName: "",
    lastName: "",
    email: "",
    dateOfBirth: "",
    schoolClass: classes[0]?.name ?? "",
    schoolClassId: classes[0]?.id ?? "",
    teacherClassId: "",
    teacherClassName: "",
    learningLanguage: "en",
    learningInterests: [],
    avatarId: "emerald",
    pin: "",
    confirmPin: "",
    consent: false,
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Fields>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{
    username: string;
    email: string;
    emailDelivered: boolean;
    resent: boolean;
  } | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendNote, setResendNote] = useState<string | null>(null);

  const age = useMemo(() => ageFromDateOfBirthInput(form.dateOfBirth), [form.dateOfBirth]);
  const ageValid = form.dateOfBirth.length === 0 || age !== null;

  function updateField<Key extends keyof SignupFormState>(key: Key, value: SignupFormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key as string];
      return next;
    });
    setMessage(null);
  }

  function selectClass(name: string) {
    const option = classes.find((entry) => entry.name === name);
    setForm((current) => ({
      ...current,
      schoolClass: option?.name ?? name,
      schoolClassId: option?.id ?? "",
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.schoolClass;
      return next;
    });
  }

  function selectTeacherClass(id: string) {
    const option = teacherClasses.find((entry) => (entry.id ?? entry.code) === id);
    setForm((current) => ({
      ...current,
      teacherClassId: id ? (option?.id ?? null) ?? "" : "",
      teacherClassName: option?.name ?? "",
    }));
  }

  function toggleInterest(interest: string) {
    setForm((current) => {
      const selected = current.learningInterests.includes(interest);
      if (!selected && current.learningInterests.length >= 5) {
        setErrors((value) => ({
          ...value,
          learningInterests: "Choose no more than five interests.",
        }));
        return current;
      }
      const next = selected
        ? current.learningInterests.filter((item) => item !== interest)
        : [...current.learningInterests, interest];
      setErrors((value) => {
        const copy = { ...value };
        delete copy.learningInterests;
        return copy;
      });
      return { ...current, learningInterests: next };
    });
    setMessage(null);
  }

  function validateStep(currentStep: number): boolean {
    const nextErrors: Fields = {};

    if (currentStep === 0) {
      if (!form.firstName.trim()) nextErrors.firstName = "Enter your first name.";
      else if (form.firstName.trim().length > 80) nextErrors.firstName = "First name is too long.";
      if (form.lastName.trim().length > 80) nextErrors.lastName = "Last name is too long.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        nextErrors.email = "Enter a valid email address so we can verify you.";
      } else if (form.email.trim().length > 255) {
        nextErrors.email = "Email must be 255 characters or fewer.";
      }
      if (!normalizeDateOfBirth(form.dateOfBirth)) {
        nextErrors.dateOfBirth = "Enter your date of birth as mm/dd/yyyy.";
      }
      if (!form.schoolClass) nextErrors.schoolClass = "Choose your school class.";
    }

    if (currentStep === 1) {
      if (!LANGUAGE_OPTIONS.some((option) => option.code === form.learningLanguage)) {
        nextErrors.learningLanguage = "Choose a learning language.";
      }
      if (form.learningInterests.length < 1) {
        nextErrors.learningInterests = "Choose at least one interest.";
      }
      if (form.learningInterests.length > 5) {
        nextErrors.learningInterests = "Choose no more than five interests.";
      }
      if (!AVATAR_IDS.includes(form.avatarId as (typeof AVATAR_IDS)[number])) {
        nextErrors.avatarId = "Choose an avatar.";
      }
    }

    if (currentStep === 2) {
      if (!/^\d{4,6}$/.test(form.pin)) {
        nextErrors.pin = "PIN must be 4 to 6 digits.";
      } else {
        const iso = normalizeDateOfBirth(form.dateOfBirth);
        if (iso && /^\d{4,6}$/.test(form.pin)) {
          // The server repeats these checks; this only catches obvious mistakes early.
          const repeated = /^(\d)\1+$/.test(form.pin);
          if (repeated) nextErrors.pin = "Choose a PIN that is not repeated digits.";
        }
      }
      if (form.pin !== form.confirmPin) nextErrors.confirmPin = "PINs do not match.";
      if (!form.consent) nextErrors.consent = "Accept the learning data consent to continue.";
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
      const data = await post("/api/student/signup", {
        ...form,
        lastName: form.lastName.trim() || null,
        schoolClassId: form.schoolClassId || null,
        teacherClassId: form.teacherClassId || null,
        teacherClassName: form.teacherClassName || null,
        referralCode: referralCode ?? null,
      });
      if (data.ok) {
        setCreated({
          username: typeof data.username === "string" ? data.username : "",
          email: typeof data.email === "string" ? data.email : form.email,
          emailDelivered: Boolean(data.emailDelivered),
          resent: Boolean(data.resent),
        });
      } else {
        const serverErrors = data.error?.fields ?? {};
        setErrors(serverErrors);
        const firstInvalidField = Object.keys(serverErrors)[0];
        if (firstInvalidField) setStep(stepForField(firstInvalidField));
        setMessage(data.error?.message ?? "Could not create your account. Please try again.");
      }
    } catch {
      setMessage("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!created || resendBusy) return;
    setResendBusy(true);
    setResendNote(null);
    try {
      const data = await post("/api/student/signup/resend", { email: created.email });
      setResendNote(
        data.ok
          ? "If this email is waiting for verification, a new link has been sent."
          : data.error?.message ?? "Could not resend the email. Please try again.",
      );
    } catch {
      setResendNote("We could not reach the server. Check your connection and try again.");
    } finally {
      setResendBusy(false);
    }
  }

  if (created) {
    return (
      <div className="space-y-5" aria-live="polite">
        <Alert tone="success">
          {created.resent
            ? "This email was already waiting for verification, so we sent a fresh link."
            : "Your student account is ready. Verify your email to activate it."}
        </Alert>

        {created.username && (
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600/80">
              Your username
            </p>
            <p className="mt-2 break-all text-2xl font-extrabold text-foreground">
              {created.username}
            </p>
            <p className="mt-2 text-sm text-foreground/65">
              Keep it safe. You will sign in with this username and the PIN you chose.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-foreground/10 bg-surface p-5 text-sm text-foreground/70">
          <p className="font-semibold text-foreground">One last step: check your email.</p>
          <p className="mt-2">
            {created.emailDelivered
              ? "We sent a verification link to"
              : "We could not deliver the email automatically. Request a new link below, or check the server console in development for"}{" "}
            <span className="font-medium text-foreground/90">{created.email}</span>. Open the
            link within 24 hours to activate the account.
          </p>
          {!created.emailDelivered && (
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={!ready || resendBusy}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-foreground/15 px-5 text-sm font-semibold text-foreground/85 transition hover:bg-foreground/5 disabled:opacity-50"
            >
              {resendBusy ? "Sending." : "Resend verification email"}
            </button>
          )}
          {resendNote && <p className="mt-3 text-xs text-foreground/60">{resendNote}</p>}
        </div>

        <Link
          href="/student/login"
          className="block rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-center text-sm font-semibold text-foreground"
        >
          Go to student sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate suppressHydrationWarning>
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {message && <Alert tone="error">{message}</Alert>}

      <div aria-label="Signup progress" className="space-y-3">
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
              <span
                className={`hidden text-xs sm:inline ${
                  index === step ? "font-semibold text-foreground" : "text-foreground/45"
                }`}
              >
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
          aria-label="Signup progress"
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
      </div>

      {step === 0 && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="signup-first-name" error={errors.firstName}>
              <TextInput
                id="signup-first-name"
                name="firstName"
                autoComplete="given-name"
                placeholder="e.g. Ama"
                value={form.firstName}
                onChange={(event) => updateField("firstName", event.target.value)}
                required
              />
            </Field>
            <Field label="Last name (optional)" htmlFor="signup-last-name" error={errors.lastName}>
              <TextInput
                id="signup-last-name"
                name="lastName"
                autoComplete="family-name"
                placeholder="e.g. Mensah"
                value={form.lastName}
                onChange={(event) => updateField("lastName", event.target.value)}
              />
            </Field>
          </div>

          <Field
            label="Email"
            htmlFor="signup-email"
            error={errors.email}
            hint="We send one verification link here. It is never shown to other learners."
          >
            <TextInput
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Date of birth"
              htmlFor="signup-dob"
              error={errors.dateOfBirth}
              hint="Format mm/dd/yyyy. Your age is calculated automatically."
            >
              <TextInput
                id="signup-dob"
                name="dateOfBirth"
                inputMode="numeric"
                autoComplete="bday"
                placeholder="mm/dd/yyyy"
                maxLength={10}
                value={form.dateOfBirth}
                onChange={(event) => updateField("dateOfBirth", event.target.value)}
                required
              />
              {form.dateOfBirth.length > 0 && (
                <p className={`text-xs ${ageValid ? "text-foreground/55" : "text-rose-600"}`}>
                  {age !== null ? `Age: ${age}` : "Keep typing a real date."}
                </p>
              )}
            </Field>

            <Field label="School class" htmlFor="signup-class" error={errors.schoolClass}>
              <select
                id="signup-class"
                name="schoolClass"
                value={form.schoolClass}
                onChange={(event) => selectClass(event.target.value)}
                className={inputClass}
                required
              >
                {classes.map((option) => (
                  <option key={`${option.id ?? option.code}-${option.name}`} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <Field
            label="Teacher-portal class (optional)"
            htmlFor="signup-teacher-class"
            error={errors.teacherClassId}
            hint="Choose the class a teacher uses. Only a teacher linked to that class can see class-level progress."
          >
            <select
              id="signup-teacher-class"
              name="teacherClassId"
              value={form.teacherClassId}
              onChange={(event) => selectTeacherClass(event.target.value)}
              className={inputClass}
            >
              <option value="">Not linked to a teacher class yet</option>
              {teacherClasses.map((option) => (
                <option key={option.id ?? option.code} value={option.id ?? option.code}>
                  {option.name}
                </option>
              ))}
            </select>
            {teacherClasses.length === 0 && (
              <p className="text-xs text-foreground/45">
                No teacher classes are linked yet. You can add this later.
              </p>
            )}
          </Field>

          <Field
            label="Learning language"
            htmlFor="signup-language"
            error={errors.learningLanguage}
            hint="Lesson copy uses this language where a translation exists. Read-aloud uses your device voice."
          >
            <select
              id="signup-language"
              name="learningLanguage"
              value={form.learningLanguage}
              onChange={(event) => updateField("learningLanguage", event.target.value)}
              className={inputClass}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <div>
            <p className="mb-3 text-sm font-medium text-foreground/80">
              Learning interests <span className="text-foreground/40">(choose 1-5)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {LEARNING_INTERESTS.map((interest) => {
                const selected = form.learningInterests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(interest)}
                    className={`rounded-full border px-4 py-2 text-xs font-medium capitalize transition ${
                      selected
                        ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-600"
                        : "border-foreground/15 bg-foreground/5 text-foreground/60 hover:text-foreground"
                    }`}
                  >
                    {interest.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>
            {errors.learningInterests && (
              <p className="mt-2 text-xs text-rose-600">{errors.learningInterests}</p>
            )}
          </div>

          <div>
            <p className="mb-3 text-sm font-medium text-foreground/80">Choose an avatar</p>
            <div className="flex flex-wrap gap-3">
              {AVATAR_IDS.map((id) => {
                const look = avatarLook(id);
                const selected = form.avatarId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`${id} avatar`}
                    aria-pressed={selected}
                    onClick={() => updateField("avatarId", id)}
                    className={`flex size-14 items-center justify-center rounded-2xl bg-linear-to-br ${look.gradient} text-2xl ring-2 transition ${
                      selected ? `${look.ring} scale-105` : "ring-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    {look.emoji}
                  </button>
                );
              })}
            </div>
            {errors.avatarId && <p className="mt-2 text-xs text-rose-600">{errors.avatarId}</p>}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Create a login PIN"
              htmlFor="signup-pin"
              error={errors.pin}
              hint="4 to 6 digits. Never share it."
            >
              <TextInput
                id="signup-pin"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={form.pin}
                onChange={(event) => updateField("pin", event.target.value.replace(/\D/g, ""))}
                required
              />
            </Field>
            <Field label="Confirm PIN" htmlFor="signup-confirm-pin" error={errors.confirmPin}>
              <TextInput
                id="signup-confirm-pin"
                name="confirmPin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={form.confirmPin}
                onChange={(event) => updateField("confirmPin", event.target.value.replace(/\D/g, ""))}
                required
              />
            </Field>
          </div>

          <div className="rounded-xl border border-foreground/10 bg-surface p-4">
            <CheckboxField
              id="signup-consent"
              checked={form.consent}
              onChange={(checked) => updateField("consent", checked)}
              error={errors.consent}
            >
              I accept storage of learning progress, learning notifications, and — only if I
              enable it later — sending this child&apos;s questions to the AI tutor provider. I
              can withdraw consent or request deletion at any time from the child controls. See
              our{" "}
              <Link href="/privacy" className="text-emerald-600 hover:underline">
                Privacy Policy
              </Link>
              .
            </CheckboxField>
          </div>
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
            Create my student account
          </SubmitButton>
        )}
      </div>

      <p className="text-center text-sm text-foreground/55">
        Already have a username?{" "}
        <Link href="/student/login" className="font-semibold text-emerald-600 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
