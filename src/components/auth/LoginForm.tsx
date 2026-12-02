"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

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
  const [busy, setBusy] = useState(false);

  async function handleParentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/login", { email, password });
      if (data.ok) {
        router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
        router.refresh();
      } else {
        setError(data.error?.message ?? "Invalid email or password.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleChildSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await post("/api/auth/child-login", { username: `kid-${childDigits}`, pin });
      if (data.ok) {
        router.push("/child/abc-learning");
        router.refresh();
      } else {
        const fields = (data.error?.fields ?? {}) as Record<string, string>;
        setError(Object.values(fields)[0] ?? data.error?.message ?? "That child ID or PIN did not match.");
      }
    } finally {
      setBusy(false);
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    // Typing digits (rather than an email) switches the form to child mode
    // automatically: the ID field is prefixed with "kid-" without re-typing.
    const digitsOnly = value.replace(/\D/g, "");
    if (digitsOnly.length >= 2 && !value.includes("@")) {
      onModeChange("child");
      setChildDigits(digitsOnly.slice(0, 6));
    }
  }

  return (
    <div className="space-y-5">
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
        <form onSubmit={handleParentSubmit} className="space-y-5" noValidate suppressHydrationWarning>
          <Field label="Email" htmlFor="login-email">
            <TextInput
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              required
            />
          </Field>

          <Field label="Password" htmlFor="login-password">
            <TextInput
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>

          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-emerald-300 hover:underline">
              Forgot your password?
            </Link>
          </div>

          <SubmitButton busy={busy} disabled={!ready}>
            Sign in securely
          </SubmitButton>

          <p className="text-center text-sm text-foreground/55">
            New to MAKENNA LAB?{" "}
            <Link href="/register" className="font-semibold text-emerald-300 hover:underline">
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
        <form onSubmit={handleChildSubmit} className="space-y-4 rounded-2xl border border-white/10 bg-[#0b1b33] p-4 text-slate-100 sm:space-y-5 sm:p-5" noValidate suppressHydrationWarning>
          <Field label="Child ID" htmlFor="child-code" hint="Type the digits from your ID (the kid- prefix is added).">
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
                onChange={(event) => setChildDigits(event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
            </div>
          </Field>

          <Field label="PIN" htmlFor="child-pin" hint="8 digits. Never share it.">
            <TextInput
              id="child-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••••••"
              maxLength={8}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
              required
            />
          </Field>

          <button
            type="submit"
            disabled={!ready || busy}
            className="inline-flex w-full items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0b1b33] transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Please wait…" : "Start learning"}
          </button>

          <p className="text-center text-sm text-slate-400">
            Are you a parent?{" "}
            <button type="button" onClick={() => onModeChange("parent")} className="font-semibold text-white hover:underline">
              Use parent sign in
            </button>
          </p>
        </form>
      )}
    </div>
  );
}
