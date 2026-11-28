"use client";

import Link from "next/link";

export default function StudentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050816] px-6 text-white">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-white/5 p-8 text-center shadow-2xl shadow-black/40 backdrop-blur-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
          Something went wrong
        </p>
        <h1 className="mt-3 text-2xl font-bold">We could not load your learning space</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          {error.message || "Check your connection and try again."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Try again
          </button>
          <Link
            href="/student/dashboard"
            className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
