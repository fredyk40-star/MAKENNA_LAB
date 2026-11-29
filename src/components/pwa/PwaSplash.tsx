"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const SPLASH_MS = 10_000;

/** Home-screen launches show the branded splash before the student sign-in screen. */
export function PwaSplash({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [showing, setShowing] = useState(enabled);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => setShowing(false), SPLASH_MS);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  if (!showing) return <>{children}</>;

  return (
    <main
      role="status"
      aria-live="polite"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-8 pt-[var(--makenna-safe-top)] pb-[var(--makenna-safe-bottom)] text-center text-foreground"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-1/3 left-1/2 size-[38rem] -translate-x-1/2 rounded-full bg-[#f5f2ff]/10 blur-3xl" />
        <div className="absolute -right-1/4 bottom-0 size-[30rem] rounded-full bg-[#6e7a3b]/20 blur-3xl" />
        <div className="absolute -left-1/4 top-1/4 size-[26rem] rounded-full bg-[#d8f3ff]/10 blur-3xl" />
      </div>
      <Image
        src="/logo/Makenna Lab Learning Emblem-1.png"
        alt="MAKENNA LAB learning emblem"
        width={300}
        height={200}
        priority
        unoptimized
        className="relative w-[min(72vw,300px)] drop-shadow-[0_18px_45px_rgba(0,0,0,0.55)]"
      />
      <p className="relative mt-8 text-2xl font-black tracking-[0.24em]">
        MAKENNA<span className="text-emerald-300">LAB</span>
      </p>
      <p className="relative mt-2 text-sm text-foreground/60">Warming up your learning lab…</p>
      <div className="relative mt-8 h-1 w-48 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
        <div className="h-full rounded-full bg-linear-to-r from-[#f5f2ff] via-[#d8f3ff] to-[#6e7a3b] [animation:makenna-splash_10s_linear_forwards]" />
      </div>
      <style jsx global>{`
        @keyframes makenna-splash {
          from { width: 0%; }
          to { width: 100%; }
        }
      `}</style>
    </main>
  );
}
