import Link from "next/link";

import type { ChildActivityResumeSession } from "@/services/child-activity-sessions";

export function ChildActivityResumeBanner({
  session,
}: {
  session: ChildActivityResumeSession | null;
}) {
  if (!session) return null;

  return (
    <aside className="mx-auto mb-4 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300/50 bg-sky-50 p-4 text-sky-950 shadow-sm dark:bg-sky-950/30 dark:text-sky-100">
      <div>
        <p className="font-bold">Ready to continue?</p>
        <p className="mt-0.5 text-sm opacity-80">Your {session.title} session is saved.</p>
      </div>
      <Link
        href={session.href}
        className="inline-flex min-h-11 items-center rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800"
      >
        Continue learning
      </Link>
    </aside>
  );
}
