import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  description: "MAKENNA LAB is offline. Saved lessons remain available.",
};

export default function OfflinePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#050816] px-5 py-16 text-white">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xl">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-200">
          <CloudOff className="size-7" aria-hidden />
        </span>
        <h1 className="mt-6 text-2xl font-bold">You&apos;re offline</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/65">
          Lessons you saved on this device are still available. Answers you finish while offline will
          sync automatically when you reconnect.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10"
          >
            Try the website again
          </Link>
          <Link
            href="/offline/lessons"
            className="rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Open saved lessons
          </Link>
        </div>
        <p className="mt-5 text-xs text-white/45">
          Passwords, PINs and parent or developer information are never stored for offline use.
        </p>
      </div>
    </main>
  );
}
