import type { Metadata } from "next";

import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { requireDeveloperPage } from "@/lib/developer/context";
import { listClientEvents } from "@/lib/telemetry/store";

export const metadata: Metadata = { title: "Client errors | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

const KIND_LABELS: Record<string, string> = {
  error: "Browser error",
  unhandled_rejection: "Unhandled rejection",
  csp_violation: "CSP violation",
  pwa_sync: "Offline sync",
  web_vital: "Web vital",
};

export default async function DeveloperTelemetryPage() {
  const context = await requireDeveloperPage("developer.analytics.read");
  const events = await listClientEvents({ limit: 100 });

  return (
    <DeveloperShell
      user={context.user}
      eyebrow="Operations"
      title="Client errors"
      description="Sanitized browser errors, CSP reports and offline sync failures reported by the PWA. No personal learner data is recorded."
    >
      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-card-border p-10 text-center">
          <p className="font-semibold text-foreground">No client reports yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Reports appear here once a browser error or CSP violation occurs on the deployed app.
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
                        event.kind === "csp_violation"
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
