"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  initialError?: string | null;
};

type LoginErrorBody = {
  error?: {
    message?: string;
    fields?: Record<string, string>;
  };
};

export function ChildLoginForm({ initialError = null }: Props) {
  const router = useRouter();
  const [digits, setDigits] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (digits.length !== 6) {
      setError("Enter the 6 digits from your Child ID.");
      return;
    }
    if (pin.length !== 8) {
      setError("Your PIN must be 8 digits.");
      return;
    }

    setLoading(true);
    try {
      const csrfResponse = await fetch("/api/auth/csrf", {
        cache: "no-store",
        credentials: "include",
      });
      if (!csrfResponse.ok) {
        throw new Error("Could not start a secure session.");
      }
      const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
      if (!csrfData.csrfToken) {
        throw new Error("Could not start a secure session.");
      }

      const response = await fetch("/api/auth/child-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfData.csrfToken,
        },
        credentials: "include",
        body: JSON.stringify({ username: `kid-${digits}`, pin }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as LoginErrorBody | null;
        if (response.status === 429) {
          setError("Too many login attempts. Please wait a few minutes and try again.");
        } else {
          const fieldMessage = data?.error?.fields ? Object.values(data.error.fields)[0] : undefined;
          setError(fieldMessage ?? data?.error?.message ?? "Login failed. Please check your ID and PIN.");
        }
        return;
      }

      router.push("/child/abc-learning");
      router.refresh();
    } catch {
      setError("Could not connect right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex min-h-screen items-center justify-center bg-background p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-card-border bg-card p-6 shadow"
      >
        <h1 className="mb-1 text-center text-2xl font-bold text-foreground">Child Login</h1>
        <p className="mb-4 text-center text-sm text-foreground/50">ABC Learning World</p>

        {error && (
          <p role="alert" className="mb-4 rounded border border-red-400/25 bg-red-400/10 p-2 text-center text-sm text-red-300">
            {error}
          </p>
        )}

        <label htmlFor="child-id-digits" className="mb-1 block text-sm font-medium text-foreground/60">
          Child ID
        </label>
        <div className="mb-1 flex overflow-hidden rounded border border-card-border bg-surface focus-within:border-primary">
          <span className="flex items-center bg-primary/10 px-3 font-semibold text-primary">kid-</span>
          <input
            id="child-id-digits"
            type="text"
            value={digits}
            onChange={(event) => setDigits(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="min-w-0 flex-1 bg-transparent p-2 text-foreground focus:outline-none"
            inputMode="numeric"
            autoComplete="username"
            placeholder="123456"
            maxLength={6}
            required
          />
        </div>
        <p className="mb-3 text-xs text-foreground/45">Use the 6 digits from the child&apos;s sign-in email.</p>

        <label htmlFor="child-pin" className="mb-1 block text-sm font-medium text-foreground/60">
          PIN
        </label>
        <div className="relative mb-4">
          <input
            id="child-pin"
            type={showPin ? "text" : "password"}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
            className="block w-full rounded border border-card-border bg-surface p-2 pr-16 text-foreground focus:border-primary focus:outline-none"
            inputMode="numeric"
            autoComplete="current-password"
            placeholder="8-digit PIN"
            maxLength={8}
            required
          />
          <button
            type="button"
            onClick={() => setShowPin((visible) => !visible)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-sm text-foreground/50 hover:text-foreground"
          >
            {showPin ? "Hide" : "Show"}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-primary py-2 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? "Logging in…" : "Login"}
        </button>

        <p className="mt-4 text-center text-sm text-foreground/50">
          Parent or teacher?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in here
          </Link>
        </p>
      </form>
    </section>
  );
}
