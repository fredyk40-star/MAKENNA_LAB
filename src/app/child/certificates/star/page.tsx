import Link from "next/link";
import type { Metadata } from "next";

import { CertificatePrintButton } from "@/components/child/CertificatePrintButton";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { db } from "@/lib/db";
import { childRewards, children } from "@/lib/db/schema";
import { and, eq, inArray } from "drizzle-orm";

export const metadata: Metadata = {
  title: "Star Certificate",
  description: "A printable certificate for your learning achievement.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ABC_REWARD = "alphabet_mastery_path_completed";
const NUMBER_MILESTONES = ["number_explorer_0_10", "maths_star", "counting_champion"] as const;

type Props = { searchParams: Promise<{ type?: string }> };

export default async function ChildStarCertificatePage({ searchParams }: Props) {
  const childId = await requireChildPageUser();
  const { type } = await searchParams;

  const [[child], rewards] = await Promise.all([
    db.select({ firstName: children.firstName, lastName: children.lastName }).from(children).where(eq(children.id, childId)).limit(1),
    db
      .select({ rewardKey: childRewards.rewardKey, earnedAt: childRewards.earnedAt })
      .from(childRewards)
      .where(and(eq(childRewards.childId, childId), inArray(childRewards.rewardKey, [ABC_REWARD, ...NUMBER_MILESTONES]))),
  ]);

  const hasAbc = rewards.some((r) => r.rewardKey === ABC_REWARD);
  const numberReward = rewards.find((r) => (NUMBER_MILESTONES as readonly string[]).includes(r.rewardKey));
  const wantsNumbers = type === "numbers";
  const showAbc = hasAbc && (!wantsNumbers || !numberReward);
  const showNumbers = Boolean(numberReward) && (!hasAbc || wantsNumbers || !showAbc);
  const earned = showAbc ? rewards.find((r) => r.rewardKey === ABC_REWARD) : numberReward;
  const eligible = hasAbc || Boolean(numberReward);

  const childName = [child?.firstName, child?.lastName].filter(Boolean).join(" ") || "Makenna Learner";
  const awardTitle = showNumbers ? "123 Numbers Star" : "ABC Learning Star";
  const awardText = showNumbers
    ? "for wonderful effort and progress in 123 Numbers World"
    : "for mastering the ABC Learning World";
  const dateText = (earned?.earnedAt ?? new Date()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <main className="mx-auto max-w-4xl py-6 print:py-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-foreground/55">Star Certificate</p>
          <h1 className="mt-1 text-2xl font-black text-foreground">Your achievement certificate</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasAbc && numberReward && (
            <>
              <Link href="/child/certificates/star?type=abc" className="inline-flex min-h-11 items-center rounded-full border border-card-border px-4 text-sm font-semibold text-foreground hover:bg-foreground/5">ABC certificate</Link>
              <Link href="/child/certificates/star?type=numbers" className="inline-flex min-h-11 items-center rounded-full border border-card-border px-4 text-sm font-semibold text-foreground hover:bg-foreground/5">Numbers certificate</Link>
            </>
          )}
          {eligible && <CertificatePrintButton />}
        </div>
      </div>

      {!eligible ? (
        <section className="rounded-3xl border border-card-border bg-card p-8 text-center">
          <div className="text-5xl" aria-hidden="true">🌟</div>
          <h2 className="mt-3 text-2xl font-bold text-foreground">Your certificate is waiting</h2>
          <p className="mx-auto mt-2 max-w-xl text-foreground/70">
            Finish all 26 letters in ABC Learning World, or reach a 123 Numbers milestone, to unlock your Star Certificate.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/child/abc-learning" className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground">Go to ABC Learning</Link>
            <Link href="/child/123-numbers" className="inline-flex min-h-11 items-center rounded-full border border-card-border px-5 text-sm font-bold text-foreground">Go to 123 Numbers</Link>
          </div>
        </section>
      ) : (
        <section className="print-sheet overflow-hidden rounded-[2rem] border border-amber-300/30 bg-[linear-gradient(180deg,#fffdf5_0%,#fff8df_100%)] p-6 text-slate-900 shadow-2xl sm:p-10">
          <div className="rounded-[1.5rem] border-4 border-double border-amber-400/60 p-6 sm:p-10">
            <div className="text-center">
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-amber-700">Makenna Lab</p>
              <p className="mt-3 text-5xl" aria-hidden="true">⭐</p>
              <h2 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">Star Certificate</h2>
              <p className="mt-4 text-base text-slate-700">This certificate is proudly awarded to</p>
              <p className="mt-3 text-3xl font-black text-emerald-700 sm:text-4xl">{childName}</p>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700">
                {awardText}.
              </p>
              <div className="mx-auto mt-6 inline-flex rounded-full border border-amber-300 bg-amber-100 px-5 py-2 text-sm font-bold text-amber-900">
                {awardTitle}
              </div>

              <div className="mt-10 grid gap-8 text-left sm:grid-cols-2">
                <div>
                  <p className="border-t border-slate-400 pt-2 text-sm font-semibold text-slate-700">Date</p>
                  <p className="mt-1 text-sm text-slate-600">{dateText}</p>
                </div>
                <div>
                  <p className="border-t border-slate-400 pt-2 text-sm font-semibold text-slate-700">Teacher / Parent signature</p>
                  <p className="mt-1 text-sm text-slate-500">__________________________</p>
                </div>
              </div>

              <p className="mt-8 text-xs text-slate-500">Makenna Lab Learning World • Keep shining and keep learning!</p>
            </div>
          </div>
        </section>
      )}

      <div className="no-print mt-4">
        <Link href="/child/abc-learning/rewards" className="text-sm font-semibold text-primary hover:underline">Back to rewards</Link>
      </div>
    </main>
  );
}
