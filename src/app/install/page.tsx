import type { Metadata } from "next";
import Link from "next/link";
import { Download, MonitorSmartphone } from "lucide-react";

import { InstallPrompt } from "@/components/pwa/InstallPrompt";

export const metadata: Metadata = {
  title: "Install the app",
  description: "Add MAKENNA LAB to your home screen for offline learning and fast launches.",
};

export default function InstallPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-4 py-12 text-foreground sm:px-7">
      <div className="w-full max-w-2xl rounded-3xl border border-foreground/10 bg-linear-to-br from-white/10 to-white/[0.03] p-6 shadow-2xl shadow-black/30 sm:p-9">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
          <MonitorSmartphone className="size-4" aria-hidden /> MAKENNA LAB PWA
        </p>
        <h1 className="mt-3 text-3xl font-bold">Learn anywhere</h1>
        <p className="mt-3 text-sm leading-relaxed text-foreground/65">
          Install the app on your computer, Android phone, iPhone or tablet. Home-screen launches open
          the student sign-in screen, while the website still opens the public landing page.
        </p>
        <div className="mt-7">
          <InstallPrompt />
        </div>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 text-sm text-foreground/55 transition hover:text-foreground"
        >
          <Download className="size-4 rotate-180" aria-hidden /> Back to the website
        </Link>
      </div>
    </main>
  );
}
