"use client";

import { Alert } from "@/components/auth/AuthFields";

export default function DeveloperError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-lg rounded-3xl border border-rose-400/25 bg-foreground/5 p-8 backdrop-blur-xl">
        <Alert tone="error">
          {error.message || "Something went wrong while loading the developer portal."}
        </Alert>
        <button
          type="button"
          onClick={reset}
          className="mt-6 w-full rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
