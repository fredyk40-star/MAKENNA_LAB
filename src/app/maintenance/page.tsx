import type { Metadata } from "next";
import Link from "next/link";
import { Wrench } from "lucide-react";

import { getMaintenanceState } from "@/lib/maintenance";

export const metadata: Metadata = {
  title: "Maintenance | MAKENNA LAB",
  description: "MAKENNA LAB is temporarily unavailable while maintenance is completed.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MaintenancePage() {
  const { message } = await getMaintenanceState();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-6 py-16 text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[720px] max-w-full -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px]"
      />
      <main className="relative w-full max-w-lg rounded-3xl border border-foreground/15 bg-foreground/5 p-8 text-center shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10">
        <span className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
          <Wrench className="size-6" aria-hidden />
        </span>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
          Scheduled maintenance
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Be right back</h1>
        <p className="mt-4 text-sm leading-relaxed text-foreground/65">{message}</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground"
          >
            Try again
          </Link>
          <Link href="/developer/login" className="text-xs text-foreground/45 hover:text-foreground/70">
            Developer sign in
          </Link>
        </div>
      </main>
    </div>
  );
}
