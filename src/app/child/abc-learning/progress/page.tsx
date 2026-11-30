import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildProgress } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "My Progress – ABC Learning World",
  description: "View your learning progress and achievements",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const childId = await requireChildPageUser();
  const progress = await listChildProgress(childId);

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-indigo-800">My Progress</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>

      {progress.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No progress recorded yet. Start by learning your letters!
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {progress.map((item) => (
            <div
              key={item.id}
              className="rounded-lg bg-white bg-opacity-80 p-4 shadow hover:shadow-lg"
            >
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold text-indigo-600">
                  {item.uppercase}/{item.lowercase}
                </span>
                <span className="text-sm text-gray-600">{item.name}</span>
              </div>
              <p className="text-sm text-gray-700">
                Completed: {item.completedFlags} &nbsp;|&nbsp; Points: {item.pointsEarned}
              </p>
              <p className="text-xs text-gray-500">
                Last activity: {item.lastActivityAt.toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}