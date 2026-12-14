/**
 * Client/edge telemetry normalization.
 *
 * This module is shared by browser code and route handlers, so it must stay
 * free of Node-only and database imports. Everything is deliberately coarse:
 * only a whitelisted event kind, a short message and scalar metadata survive.
 * Query strings are stripped and credential-like keys are dropped so a report
 * can never carry a PIN, token, cookie or learner's answer.
 */

export const TELEMETRY_KINDS = [
  "error",
  "unhandled_rejection",
  "csp_violation",
  "pwa_sync",
  "web_vital",
  "marketing_event",
] as const;

export type TelemetryKind = (typeof TELEMETRY_KINDS)[number];

export type TelemetryEvent = {
  kind: TelemetryKind;
  level: "error" | "warn" | "info";
  message: string | null;
  source: string | null;
  pageUrl: string | null;
  metadata: Record<string, string | number | boolean> | null;
};

const MAX_MESSAGE = 500;
const MAX_URL = 500;
const MAX_SOURCE = 500;
const MAX_METADATA_KEYS = 8;
const MAX_METADATA_VALUE = 200;
const SENSITIVE_KEY = /pass(?:word)?|pin|token|secret|cookie|authorization|api.?key|e-?mail|session/i;
const MARKETING_ACTIONS = ["cta_click", "signup_complete"] as const;
const MARKETING_TARGETS = [
  "parent_signup",
  "student_signup",
  "teacher_login",
  "sample_lesson",
  "sign_in",
] as const;
const MARKETING_PATHS = ["/", "/register", "/student/signup"] as const;

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const withoutQuery = value.replace(/[?#][^\s]*/g, "");
  const text = withoutQuery.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.slice(0, max);
}

function levelFor(kind: TelemetryKind, requested: unknown): TelemetryEvent["level"] {
  if (kind === "csp_violation" || kind === "pwa_sync") return "warn";
  return requested === "warn" || requested === "info" || requested === "error" ? requested : "error";
}

function cleanMetadata(value: unknown): Record<string, string | number | boolean> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries: Array<[string, string | number | boolean]> = [];
  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    if (entries.length >= MAX_METADATA_KEYS) break;
    const key = rawKey.slice(0, 60);
    if (!key || SENSITIVE_KEY.test(key)) continue;
    if (typeof rawValue === "boolean" || typeof rawValue === "number") {
      entries.push([key, rawValue]);
    } else if (typeof rawValue === "string") {
      const cleaned = cleanText(rawValue, MAX_METADATA_VALUE);
      if (cleaned) entries.push([key, cleaned]);
    }
  }
  return entries.length ? Object.fromEntries(entries) : null;
}

export function sanitizeTelemetry(input: unknown): TelemetryEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const kind = TELEMETRY_KINDS.includes(raw.kind as TelemetryKind)
    ? (raw.kind as TelemetryKind)
    : null;
  if (!kind) return null;

  if (kind === "marketing_event") {
    const metadata =
      raw.metadata && typeof raw.metadata === "object" && !Array.isArray(raw.metadata)
        ? (raw.metadata as Record<string, unknown>)
        : {};
    const event = MARKETING_ACTIONS.includes(metadata.event as (typeof MARKETING_ACTIONS)[number])
      ? (metadata.event as (typeof MARKETING_ACTIONS)[number])
      : null;
    const target = MARKETING_TARGETS.includes(metadata.target as (typeof MARKETING_TARGETS)[number])
      ? (metadata.target as (typeof MARKETING_TARGETS)[number])
      : null;
    const pageUrl = cleanText(raw.pageUrl, MAX_URL);
    if (
      !event ||
      !target ||
      !pageUrl ||
      !MARKETING_PATHS.includes(pageUrl as (typeof MARKETING_PATHS)[number]) ||
      (event === "signup_complete" && target !== "parent_signup" && target !== "student_signup")
    ) {
      return null;
    }

    return {
      kind,
      level: "info",
      message: event,
      source: target,
      pageUrl,
      metadata: { event, target },
    };
  }

  return {
    kind,
    level: levelFor(kind, raw.level),
    message: cleanText(raw.message, MAX_MESSAGE),
    source: cleanText(raw.source, MAX_SOURCE),
    pageUrl: cleanText(raw.pageUrl, MAX_URL),
    metadata: cleanMetadata(raw.metadata),
  };
}

/** Converts a browser CSP report (`application/csp-report` or `reports+json`). */
export function telemetryFromCspReport(body: unknown): TelemetryEvent | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;

  // Legacy bodies wrap the report in `csp-report`; the Reporting API wraps it
  // in `body`. Both are flattened to the same field names below.
  const nested = record["csp-report"] ?? record.body ?? record;
  const report = (nested && typeof nested === "object" ? nested : record) as Record<string, unknown>;

  const violated = report["violated-directive"] ?? report.effectiveDirective ?? report.effective_directive;
  const blocked = report["blocked-uri"] ?? report.blockedURL ?? report.blocked_uri;
  const documentUrl = report["document-uri"] ?? report.documentURL ?? report.document_uri;
  const disposition = report.disposition;

  return {
    kind: "csp_violation",
    level: "warn",
    message: cleanText(
      `CSP ${typeof violated === "string" ? violated : "violation"}: ${typeof blocked === "string" ? blocked : "blocked resource"}`,
      MAX_MESSAGE,
    ),
    source: "content-security-policy",
    pageUrl: cleanText(documentUrl, MAX_URL),
    metadata: cleanMetadata({
      violatedDirective: typeof violated === "string" ? violated : undefined,
      blockedURI: typeof blocked === "string" ? blocked : undefined,
      disposition: typeof disposition === "string" ? disposition : undefined,
    }),
  };
}
