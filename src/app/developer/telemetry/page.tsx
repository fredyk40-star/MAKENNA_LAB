import type { Metadata } from "next";

import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { requireDeveloperPage } from "@/lib/developer/context";
import { getMarketingEventSummary, listClientEvents } from "@/lib/telemetry/store";

export const metadata: Metadata = { title: "Client events | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

const KIND_LABELS: Record<string, string> = {
  error: "Browser error",
  unhandled_rejection: "Unhandled rejection",
  csp_violation: "CSP violation",
  pwa_sync: "Offline sync",
  web_vital: "Web vital",
  marketing_event: "Marketing funnel",
};

export default async function DeveloperTelemetryPage() {
  const context = await requireDeveloperPage("developer.analytics.read");
  const [events, marketingSummary] = await Promise.all([
    listClientEvents({ limit: 100 }),
    getMarketingEventSummary(),
  ]);
  const countEvents = (event: "cta_click" | "signup_complete", target?: string) =>
    marketingSummary
      .filter((item) => item.event === event && (!target || item.target === target))
      .reduce((total, item) => total + item.count, 0);

  return (
    <DeveloperShell
      user={context.user}
      eyebrow="Operations"
      title="Client events"
      description="Sanitized browser diagnostics and coarse landing-page funnel events. Marketing events contain no form details or persistent visitor ID."
    >
      <section className="mb-6 rounded-2xl border border-card-border bg-card p-5">
        <h2 className="font-semibold text-foreground">Landing funnel · last 30 days</h2>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "CTA clicks", value: countEvents("cta_click") },
            { label: "Parent registrations", value: countEvents("signup_complete", "parent_signup") },
            { label: "Student registrations", value: countEvents("signup_complete", "student_signup") },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-card-border bg-background/60 p-4">
              <dt className="text-sm text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 text-2xl font-bold text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Counts are event totals, not unique visitors; registrations are not linked to specific CTA clicks.
        </p>
      </section>

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-card-border p-10 text-center">
          <p className="font-semibold text-foreground">No client reports yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Browser diagnostics and public-site funnel events appear here after they are reported by a visitor.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-card-border">
          <table className="responsive-table w-full min-w-[860px] text-left text-sm">
            <thead className="bg-card text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Kind</th>
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3">Page</th>
                <th className="px-4 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {events.map((event) => (
                <tr key={event.id} className="align-top">
                  <td data-label="When" className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {event.createdAt.slice(0, 16).replace("T", " ")}
                  </td>
                  <td data-label="Kind" className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        event.kind === "marketing_event"
                          ? "bg-emerald-400/15 text-emerald-600"
                          : event.kind === "csp_violation"
                          ? "bg-amber-400/15 text-amber-600"
                          : event.kind === "pwa_sync"
                            ? "bg-sky-400/15 text-sky-600"
                            : "bg-rose-400/15 text-rose-600"
                      }`}
                    >
                      {KIND_LABELS[event.kind] ?? event.kind}
                    </span>
                  </td>
                  <td data-label="Message" className="max-w-xs px-4 py-3 text-foreground">{event.message ?? "—"}</td>
                  <td data-label="Page" className="max-w-40 truncate px-4 py-3 text-xs text-muted-foreground">{event.pageUrl ?? "—"}</td>
                  <td data-label="Source" className="max-w-48 truncate px-4 py-3 text-xs text-muted-foreground">{event.source ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DeveloperShell>
  );
}
