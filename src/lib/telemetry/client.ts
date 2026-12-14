"use client";

/**
 * Browser telemetry delivery. Uses `sendBeacon` so reports still leave the page
 * during an unload, falls back to fetch, and caps duplicate reports per session
 * so a render loop cannot flood the endpoint. No cookies or tokens are read.
 */

const seen = new Map<string, number>();
const MAX_DUPLICATES = 3;
const SESSION_KEY = "makenna:telemetry";

type Report = {
  kind: "error" | "unhandled_rejection" | "pwa_sync" | "web_vital" | "marketing_event";
  level?: "error" | "warn" | "info";
  message?: string;
  source?: string;
  metadata?: Record<string, string | number | boolean>;
};

function duplicateKey(report: Report): string {
  return `${report.kind}:${report.message ?? ""}:${report.source ?? ""}`;
}

function shouldSend(key: string): boolean {
  const count = seen.get(key) ?? 0;
  if (count >= MAX_DUPLICATES) return false;
  seen.set(key, count + 1);
  return true;
}

export function reportTelemetry(report: Report): void {
  if (typeof window === "undefined") return;
  if (report.kind !== "marketing_event" && !shouldSend(duplicateKey(report))) return;

  const payload = JSON.stringify({
    kind: report.kind,
    level: report.level,
    message: report.message?.slice(0, 500),
    source: report.source?.slice(0, 500),
    pageUrl: window.location.pathname,
    metadata: report.metadata,
  });

  try {
    if ("sendBeacon" in navigator && navigator.sendBeacon("/api/telemetry", payload)) {
      return;
    }
  } catch {
    // Fall through to fetch.
  }

  try {
    void fetch("/api/telemetry", {
      method: "POST",
      keepalive: true,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: payload,
    }).catch(() => undefined);
  } catch {
    // Nothing else can be done from the browser.
  }
}

export function reportMarketingEvent(
  event: "cta_click" | "signup_complete",
  target: "parent_signup" | "student_signup" | "teacher_login" | "sample_lesson" | "sign_in",
): void {
  reportTelemetry({
    kind: "marketing_event",
    level: "info",
    message: event,
    source: target,
    metadata: { event, target },
  });
}

export function reportClientError(error: unknown, source: string): void {
  if (error instanceof Error) {
    reportTelemetry({
      kind: "error",
      message: `${error.name}: ${error.message}`,
      source,
      metadata: { ...(error.stack ? { topFrame: error.stack.split("\n")[1]?.trim() } : {}) },
    });
    return;
  }
  if (typeof error === "string") {
    reportTelemetry({ kind: "error", message: error, source });
  }
}

/** Remembers one install/offline capability check per browser session. */
export function reportOnce(kind: Report["kind"], message: string, metadata?: Report["metadata"]): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${kind}:${message}`;
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    const sent: string[] = stored ? (JSON.parse(stored) as string[]) : [];
    if (sent.includes(key)) return;
    sent.push(key);
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(sent.slice(-20)));
  } catch {
    // Storage may be unavailable in private mode; still report once per page.
  }
  reportTelemetry({ kind, level: "info", message, metadata });
}
