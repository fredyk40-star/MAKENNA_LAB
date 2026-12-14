import "server-only";

import { and, count, desc, eq, gte, lt } from "drizzle-orm";

import { db } from "@/lib/db";
import { clientEvents } from "@/lib/db/schema";
import type { TelemetryEvent } from "@/lib/telemetry/events";

export type ClientEventRow = {
  id: string;
  kind: string;
  level: string;
  message: string | null;
  source: string | null;
  pageUrl: string | null;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
};

/** Stores a sanitized telemetry event. Never throws into the caller's flow. */
export async function recordClientEvent(event: TelemetryEvent, request: Request): Promise<void> {
  try {
    await db.insert(clientEvents).values({
      kind: event.kind,
      level: event.level,
      message: event.message,
      source: event.source,
      pageUrl: event.pageUrl,
      userAgent: event.kind === "marketing_event"
        ? null
        : event.metadata?.userAgent
          ? String(event.metadata.userAgent).slice(0, 300)
          : request.headers.get("user-agent")?.slice(0, 300),
      metadata: event.metadata ? { ...event.metadata, userAgent: undefined } : null,
    });
  } catch (error) {
    // Telemetry must never break the request that produced it.
    console.error("[telemetry] failed to store client event", error);
  }
}

export async function listClientEvents(input: {
  kind?: string;
  limit?: number;
} = {}): Promise<ClientEventRow[]> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const base = db.select({
    id: clientEvents.id,
    kind: clientEvents.kind,
    level: clientEvents.level,
    message: clientEvents.message,
    source: clientEvents.source,
    pageUrl: clientEvents.pageUrl,
    userAgent: clientEvents.userAgent,
    metadata: clientEvents.metadata,
    createdAt: clientEvents.createdAt,
  }).from(clientEvents);

  const query = input.kind ? base.where(eq(clientEvents.kind, input.kind)) : base;
  const rows = await query.orderBy(desc(clientEvents.createdAt)).limit(limit);

  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function getMarketingEventSummary(days = 30): Promise<
  Array<{ event: "cta_click" | "signup_complete"; target: string; count: number }>
> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      event: clientEvents.message,
      target: clientEvents.source,
      count: count(),
    })
    .from(clientEvents)
    .where(and(eq(clientEvents.kind, "marketing_event"), gte(clientEvents.createdAt, cutoff)))
    .groupBy(clientEvents.message, clientEvents.source);

  return rows.flatMap((row) => {
    if (
      (row.event !== "cta_click" && row.event !== "signup_complete") ||
      !row.target
    ) {
      return [];
    }
    return [{ event: row.event, target: row.target, count: row.count }];
  });
}

/** Removes reports older than the retention window. Called by the cron route. */
export async function pruneClientEvents(days = 30): Promise<number> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [result] = await db.delete(clientEvents).where(lt(clientEvents.createdAt, cutoff));
  return Number(result.affectedRows ?? 0);
}
