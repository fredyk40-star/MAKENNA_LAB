import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildNumberProgress } from "@/services/numbers";

export const metadata: Metadata = {
  title: "My Progress – 123 Numbers World",
  description: "See completed Numbers World activities, scores, and points.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function activityName(key: string) {
  if (key.startsWith("learn-number-")) return `Learn number ${key.slice("learn-number-".length)}`;
  const names: Record<string, string> = {
    "count-objects": "Count Objects",
    "number-names": "Number Names",
    "number-tracing": "Number Tracing",
    "number-matching": "Number & Quantity Matching",
    "compare-numbers": "Compare Numbers",
    "number-ordering": "Number Ordering",
    "number-operations": "Addition & Subtraction",
    "number-patterns": "Number Patterns",
    "shapes-measurement": "Shapes & Measurement",
    "everyday-mathematics": "Everyday Mathematics",
    "everyday-money": "Ghana Cedi Money",
    "everyday-time": "Telling Time",
    "everyday-days": "Days & Routines",
    "number-game-bubbles": "Bubble Pop Counting",
    "number-game-detective": "Number Detective",
    "number-game-ten-frame": "Ten-Frame Match",
    "number-game-market": "Market Change",
    "number-practice-counting": "Counting Quiz",
    "number-practice-names": "Number Names Quiz",
    "number-practice-operations": "Operations Quiz",
    "number-practice-shapes": "Shapes Quiz",
    "number-practice-money": "Money Quiz",
  };
  return names[key] ?? "Maths Activity";
}

export default async function NumberProgressPage() {
  const childId = await requireChildPageUser();
  const progress = await listChildNumberProgress(childId);
  const completedActivities = progress.reduce((sum, item) => sum + item.completionCount, 0);
  const totalPoints = progress.reduce((sum, item) => sum + item.totalPoints, 0);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-cyan-600 to-blue-700 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">My Progress</h1>
        <p className="mt-2 text-white/90">Every activity is a step towards becoming a Maths Star.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Progress summary">
        {[
          ["Activities completed", String(completedActivities)],
          ["Points earned", String(totalPoints)],
          ["Topics practised", String(progress.length)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-card-border bg-card p-5 text-center shadow-sm">
            <p className="text-3xl font-black text-primary">{value}</p>
            <p className="mt-1 text-sm font-semibold text-foreground/65">{label}</p>
          </div>
        ))}
      </section>

      {progress.length === 0 ? (
        <p className="rounded-2xl border border-card-border bg-card p-5 text-center text-foreground/65">
          No progress recorded yet. Choose an activity and your completed work will appear here.
        </p>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2" aria-label="Activity progress">
          {progress.map((item) => (
            <article key={item.id} className="rounded-2xl border border-card-border bg-card p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold text-foreground">{activityName(item.activityKey)}</h2>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">{item.totalPoints} ★</span>
              </div>
              <div className="mt-3 flex justify-between text-sm text-foreground/65">
                <span>Completed {item.completionCount} {item.completionCount === 1 ? "time" : "times"}</span>
                <span>Best score {item.bestScore}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-foreground/10" role="progressbar" aria-label={`${activityName(item.activityKey)} best score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.bestScore}>
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${item.bestScore}%` }} />
              </div>
              <p className="mt-3 text-xs text-foreground/50">Last practised {item.lastActivityAt.toLocaleDateString()}</p>
            </article>
          ))}
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/child/123-numbers/rewards" className="rounded-full bg-primary px-5 py-3 text-sm font-bold text-white hover:opacity-90">See my badges</Link>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary hover:bg-foreground/5">Back to Numbers World</Link>
      </div>
    </main>
  );
}
