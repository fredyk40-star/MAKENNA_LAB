import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff, Download, LibraryBig, MessageCircleMore } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  description: "MAKENNA LAB is offline. Saved lessons and activities remain available.",
};

export default function OfflinePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-5 py-16 text-foreground">
      <div className="w-full max-w-lg rounded-3xl border border-foreground/10 bg-foreground/5 p-8 text-center backdrop-blur-xl">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-200">
          <CloudOff className="size-7" aria-hidden />
        </span>
        <h1 className="mt-6 text-2xl font-bold">You&apos;re offline</h1>
        <p className="mt-3 text-sm leading-relaxed text-foreground/65">
          Content you saved on this device is still available. Learning progress you submit now will be queued and
          synced automatically when you reconnect.
        </p>
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <Link
            href="/offline/lessons"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <LibraryBig className="size-4" aria-hidden />
            Saved lessons
          </Link>
          <Link
            href="/offline/tutor"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-5 py-2.5 text-sm font-semibold text-emerald-100"
          >
            <MessageCircleMore className="size-4" aria-hidden />
            Offline tutor
          </Link>
          <Link
            href="/install"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10"
          >
            <Download className="size-4" aria-hidden />
            Install app
          </Link>
          <Link
            href="/student/login"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10"
          >
            Student sign in
          </Link>
        </div>
        <p className="mt-5 text-xs text-foreground/45">
          Passwords, PINs and parent or developer information are never stored for offline use.
        </p>
      </div>
    </main>
  );
}
