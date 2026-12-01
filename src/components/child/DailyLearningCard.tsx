import Link from "next/link";

type Props = {
  currentStreak: number;
  longestStreak: number;
  missionComplete: boolean;
};

export function DailyLearningCard({ currentStreak, longestStreak, missionComplete }: Props) {
  return (
    <section className="grid gap-4 rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-400/10 to-rose-400/10 p-5 shadow-sm sm:grid-cols-2 sm:p-6">
      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-amber-200">🔥 Learning streak</p>
        <p className="mt-1 text-2xl font-extrabold text-foreground">
          {currentStreak} {currentStreak === 1 ? "day" : "days"}
        </p>
        <p className="mt-1 text-sm text-foreground/65">
          Longest streak: {longestStreak} {longestStreak === 1 ? "day" : "days"}
        </p>
      </div>

      <div className="rounded-xl border border-foreground/10 bg-background/60 p-4">
        <p className="font-bold text-foreground">Today&apos;s 5-Minute Mission</p>
        <p className="mt-1 text-sm text-foreground/65">
          {missionComplete
            ? "You finished your five-question counting quiz today. Great work!"
            : "Answer five quick counting questions to finish today's mission."}
        </p>
        <Link
          href="/child/123-numbers/practice?mission=1"
          className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {missionComplete ? "Practise again" : "Start mission"}
        </Link>
      </div>
    </section>
  );
}
