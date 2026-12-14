"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, X } from "lucide-react";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { useShake } from "@/hooks/use-shake";
import {
  clearLoginFieldError,
  loginFailureFeedback,
  type LoginFieldErrors,
} from "@/lib/auth/login-feedback";

export function LoginForm({
  next,
  mode,
  onModeChange,
}: {
  next?: string;
  mode: "parent" | "child";
  onModeChange: (mode: "parent" | "child") => void;
}) {
  const router = useRouter();
  const { post, ready, csrfError } = useAuthFetch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [childDigits, setChildDigits] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [parentFieldErrors, setParentFieldErrors] = useState<LoginFieldErrors>({});
  const [childFieldErrors, setChildFieldErrors] = useState<LoginFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { shakeRef: parentShakeRef, shake: shakeParent } = useShake<HTMLFormElement>();
  const { shakeRef: childShakeRef, shake: shakeChild } = useShake<HTMLFormElement>();

  const [showTeacher, setShowTeacher] = useState(false);
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherFieldErrors, setTeacherFieldErrors] = useState<LoginFieldErrors>({});
  const [teacherBusy, setTeacherBusy] = useState(false);
  const { shakeRef: teacherShakeRef, shake: shakeTeacher } = useShake<HTMLFormElement>();

  async function handleParentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setParentFieldErrors({});
    setBusy(true);
    try {
      const data = await post("/api/auth/login", { email, password });
      if (data.ok) {
        router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
        router.refresh();
      } else {
        const feedback = loginFailureFeedback(data.error, {
          fallback: "Invalid email or password.",
          fieldMap: { email: "email", password: "password" },
          primaryField: "password",
        });
        setError(feedback.summary);
        setParentFieldErrors(feedback.fields);
        if (feedback.shake) shakeParent();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleChildSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setChildFieldErrors({});
    setBusy(true);
    try {
      const data = await post("/api/auth/child-login", { username: `kid-${childDigits}`, pin });
      if (data.ok) {
        router.push("/child/abc-learning");
        router.refresh();
      } else {
        const feedback = loginFailureFeedback(data.error, {
          fallback: "That child ID or PIN did not match.",
          fieldMap: { username: "username", pin: "pin" },
          primaryField: "pin",
        });
        setError(feedback.summary);
        setChildFieldErrors(feedback.fields);
        if (feedback.shake) shakeChild();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTeacherSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTeacherError(null);
    setTeacherFieldErrors({});
    setTeacherBusy(true);
    try {
      const data = await post("/api/teacher/login", { email: teacherEmail, password: teacherPassword });
      if (data.ok) {
        router.push("/teacher/dashboard");
        router.refresh();
      } else {
        const feedback = loginFailureFeedback(data.error, {
          fallback: "Sign-in failed. Check your details and try again.",
          fieldMap: { email: "email", password: "password" },
          primaryField: "password",
        });
        setTeacherError(feedback.summary);
        setTeacherFieldErrors(feedback.fields);
        if (feedback.shake) shakeTeacher();
      }
    } finally {
      setTeacherBusy(false);
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    setParentFieldErrors((current) => clearLoginFieldError(current, "email"));
    const digitsOnly = value.replace(/\D/g, "");
    if (digitsOnly.length >= 2 && !value.includes("@")) {
      onModeChange("child");
      setChildDigits(digitsOnly.slice(0, 6));
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex rounded-xl border border-foreground/15 bg-foreground/5 p-1" role="tablist" aria-label="Choose sign-in type">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "parent"}
          onClick={() => onModeChange("parent")}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "parent" ? "bg-background text-foreground shadow" : "text-foreground/60"}`}
        >
          Parent
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "child"}
          onClick={() => onModeChange("child")}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "child" ? "bg-background text-foreground shadow" : "text-foreground/60"}`}
        >
          Child
        </button>
      </div>

      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {mode === "parent" ? (
        <form
          ref={parentShakeRef}
          onSubmit={handleParentSubmit}
          className="space-y-4 sm:space-y-5"
          noValidate
          suppressHydrationWarning
        >
          <Field label="Email" htmlFor="login-email" error={parentFieldErrors.email}>
            <TextInput
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              invalid={Boolean(parentFieldErrors.email)}
              aria-describedby={parentFieldErrors.email ? "login-email-error" : undefined}
              required
            />
          </Field>

          <Field label="Password" htmlFor="login-password" error={parentFieldErrors.password}>
            <TextInput
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setParentFieldErrors((current) => clearLoginFieldError(current, "password"));
              }}
              invalid={Boolean(parentFieldErrors.password)}
              aria-describedby={parentFieldErrors.password ? "login-password-error" : undefined}
              required
            />
          </Field>

          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-emerald-600 hover:underline">
              Forgot your password?
            </Link>
          </div>

          <SubmitButton busy={busy} disabled={!ready}>
            Sign in securely
          </SubmitButton>

          <p className="text-center text-sm text-foreground/55">
            New to MAKENNA LAB?{" "}
            <Link href="/register" className="font-semibold text-emerald-600 hover:underline">
              Create a parent account
            </Link>
          </p>
          <p className="text-center text-xs text-foreground/40">
            Haven&apos;t verified your email yet?{" "}
            <Link href="/verify-email" className="text-foreground/60 hover:underline">
              Verify now
            </Link>
          </p>
        </form>
      ) : (
        <form
          ref={childShakeRef}
          onSubmit={handleChildSubmit}
          className="space-y-4 rounded-2xl border border-card-border bg-surface p-4 text-foreground sm:space-y-5 sm:p-5"
          noValidate
          suppressHydrationWarning
        >
          <Field
            label="Child ID"
            htmlFor="child-code"
            hint="Type the digits from your ID (the kid- prefix is added)."
            error={childFieldErrors.username}
          >
            <div className="flex items-center gap-2">
              <span className="rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-3 text-sm text-foreground/70">kid-</span>
              <TextInput
                id="child-code"
                name="childCode"
                inputMode="numeric"
                autoComplete="off"
                placeholder="123456"
                maxLength={6}
                value={childDigits}
                onChange={(event) => {
                  setChildDigits(event.target.value.replace(/\D/g, "").slice(0, 6));
                  setChildFieldErrors((current) => clearLoginFieldError(current, "username"));
                }}
                invalid={Boolean(childFieldErrors.username)}
                aria-describedby={childFieldErrors.username ? "child-code-error" : undefined}
                required
              />
            </div>
          </Field>

          <Field
            label="PIN"
            htmlFor="child-pin"
            hint="8 digits. Never share it."
            error={childFieldErrors.pin}
          >
            <TextInput
              id="child-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••••••"
              maxLength={8}
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.replace(/\D/g, "").slice(0, 8));
                setChildFieldErrors((current) => clearLoginFieldError(current, "pin"));
              }}
              invalid={Boolean(childFieldErrors.pin)}
              aria-describedby={childFieldErrors.pin ? "child-pin-error" : undefined}
              required
            />
          </Field>

          <button
            type="submit"
            disabled={!ready || busy}
            className="inline-flex w-full items-center justify-center rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Please wait…" : "Start learning"}
          </button>

          <p className="text-center text-sm text-muted-foreground">
            Are you a parent?{" "}
            <button type="button" onClick={() => onModeChange("parent")} className="font-semibold text-foreground hover:underline">
              Use parent sign in
            </button>
          </p>
        </form>
      )}

      <div className="border-t border-foreground/10 pt-4">
        <button
          type="button"
          onClick={() => { setShowTeacher(true); setTeacherError(null); }}
          className="group flex w-full items-center justify-between rounded-2xl border border-sky-400/20 bg-sky-400/5 px-4 py-3 text-left transition hover:border-sky-400/35 hover:bg-sky-400/10"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-400/15 text-sky-600">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-semibold text-foreground">Teacher sign in</span>
              <span className="block text-xs text-foreground/55">Access your classroom and assignments</span>
            </span>
          </span>
          <span className="text-xs font-semibold text-sky-600 transition group-hover:translate-x-0.5">Open →</span>
        </button>
      </div>

      {/* Teacher sliding panel */}
      {/* `invisible` matters: the glass stage has a backdrop-filter, which makes
          it a containing block for fixed children, so a merely translated-off
          drawer can still paint over the illustration. */}
      <div className={`fixed inset-0 z-50 ${showTeacher ? "visible pointer-events-auto" : "invisible pointer-events-none"}`} aria-hidden={!showTeacher}>
        <button
          type="button"
          aria-label="Close teacher sign in"
          onClick={() => setShowTeacher(false)}
          className={`absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 ${showTeacher ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[min(92vw,28rem)] flex-col border-r border-card-border bg-surface text-foreground shadow-2xl transition-transform duration-300 ease-out ${showTeacher ? "translate-x-0" : "-translate-x-full"}`}
          role="dialog"
          aria-modal="true"
          aria-label="Teacher sign in"
        >
          <div className="flex items-start justify-between gap-4 border-b border-card-border px-6 py-5">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
                <GraduationCap className="size-4" aria-hidden /> Teacher portal
              </p>
              <h2 className="mt-2 text-2xl font-bold text-foreground">Teacher sign in</h2>
              <p className="mt-1 text-sm text-foreground">Sign in to manage your class and assignments.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowTeacher(false)}
              className="inline-flex size-10 items-center justify-center rounded-full border border-card-border text-foreground transition hover:bg-surface"
              aria-label="Close"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6">
            {teacherError && <div className="mb-4"><Alert tone="error">{teacherError}</Alert></div>}
            <form
              ref={teacherShakeRef}
              onSubmit={handleTeacherSubmit}
              className="space-y-5"
              noValidate
            >
              <Field label="Teacher email" htmlFor="teacher-email" error={teacherFieldErrors.email}>
                <TextInput
                  id="teacher-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@school.edu.gh"
                  value={teacherEmail}
                  onChange={(event) => {
                    setTeacherEmail(event.target.value);
                    setTeacherFieldErrors((current) => clearLoginFieldError(current, "email"));
                  }}
                  invalid={Boolean(teacherFieldErrors.email)}
                  aria-describedby={teacherFieldErrors.email ? "teacher-email-error" : undefined}
                  required
                />
              </Field>

              <Field
                label="Password"
                htmlFor="teacher-password"
                hint="Teacher accounts are created by a MAKENNA LAB administrator."
                error={teacherFieldErrors.password}
              >
                <TextInput
                  id="teacher-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={teacherPassword}
                  onChange={(event) => {
                    setTeacherPassword(event.target.value);
                    setTeacherFieldErrors((current) => clearLoginFieldError(current, "password"));
                  }}
                  invalid={Boolean(teacherFieldErrors.password)}
                  aria-describedby={teacherFieldErrors.password ? "teacher-password-error" : undefined}
                  required
                />
              </Field>

              <button
                type="submit"
                disabled={!ready || teacherBusy}
                className="inline-flex w-full items-center justify-center rounded-full bg-sky-400 px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {teacherBusy ? "Signing in…" : "Sign in to classroom"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Need the full page?{" "}
              <Link href="/teacher/login" className="font-semibold text-sky-600 hover:underline">
                Open teacher login
              </Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
