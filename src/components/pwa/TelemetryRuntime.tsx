"use client";

import { useEffect } from "react";

import { reportTelemetry } from "@/lib/telemetry/client";

/**
 * Installs the client error reporters once per app shell. Rendered from the
 * root layout so parent, student and public pages all report through the same
 * sanitized endpoint, including when the browser is offline (the report is
 * simply dropped, never queued with user data).
 */
export function TelemetryRuntime() {
  useEffect(() => {
    function onError(event: ErrorEvent) {
      reportTelemetry({
        kind: "error",
        message: event.message || event.error?.message || "Unknown browser error",
        source: event.filename || "window.error",
        metadata: {
          line: event.lineno || 0,
          column: event.colno || 0,
          ...(event.error?.name ? { errorName: event.error.name } : {}),
        },
      });
    }

    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      reportTelemetry({
        kind: "unhandled_rejection",
        message: reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason).slice(0, 300),
        source: "unhandledrejection",
      });
    }

    function onSync(event: Event) {
      const detail = (event as CustomEvent<{ failed?: number; blocked?: number }>).detail;
      if (!detail || (!detail.failed && !detail.blocked)) return;
      reportTelemetry({
        kind: "pwa_sync",
        level: detail.blocked ? "warn" : "info",
        message: "Offline submissions could not be synchronized",
        metadata: { failed: detail.failed ?? 0, blocked: detail.blocked ?? 0 },
      });
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("makenna:pwa-sync", onSync);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("makenna:pwa-sync", onSync);
    };
  }, []);

  return null;
}
