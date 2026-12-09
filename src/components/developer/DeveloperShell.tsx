import type { ReactNode } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

import { DeveloperAccountBar } from "@/components/developer/DeveloperAccountBar";
import { DeveloperNav } from "@/components/developer/DeveloperNav";
import { Navbar } from "@/components/shared/Navbar";
import type { DeveloperUser } from "@/lib/developer/dto";

/**
 * Shared glass frame for every developer-portal page. User data is passed from
 * a server component; no hashes, tokens or secrets cross this boundary.
 */
export function DeveloperShell({
  user,
  eyebrow,
  title,
  description,
  children,
}: {
  user: DeveloperUser;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground" data-theme="ember">
      <Navbar mode="portal" />
      <main className="relative flex flex-1 flex-col items-center px-4 pb-32 pt-24 sm:px-6 lg:px-8 lg:pb-24 lg:pt-28">
        <div aria-hidden className="pointer-events-none absolute left-1/4 top-20 h-[420px] w-[720px] rounded-full bg-emerald-500/10 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute right-0 top-72 h-[320px] w-[320px] rounded-full bg-indigo-500/10 blur-[120px]" />

        <div className="relative grid w-full max-w-[1500px] gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-24 z-30 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-3xl border border-foreground/15 bg-card/90 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                <ShieldCheck className="size-3" aria-hidden /> Super admin
              </span>
              <div className="mt-4">
                <DeveloperNav />
              </div>
            </div>
          </aside>

          <section className="relative z-0 min-w-0">
            <div className="rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                <Sparkles className="size-3" aria-hidden /> {eyebrow}
              </span>
              <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/60">{description}</p>
              <div className="mt-5">
                <DeveloperAccountBar user={user} />
              </div>
            </div>
            <div className="mt-6 space-y-6">{children}</div>
          </section>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <DeveloperNav variant="mobile" />
      </div>
    </div>
  );
}
