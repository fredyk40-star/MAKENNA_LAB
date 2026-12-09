"use client";

import { useState } from "react";
import { CheckCircle2, Download, Loader2 } from "lucide-react";

import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";

export function ChildDataDownloadButton({ href }: { href: string }) {
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  async function download() {
    if (busy) return;
    setBusy(true);
    setComplete(false);
    setProgress(15);
    setError("");

    try {
      const response = await fetch(href, { credentials: "include", cache: "no-store" });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Sign in again to download this data."
            : "The data export could not be prepared. Please try again.",
        );
      }

      setProgress(65);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = response.headers
        .get("content-disposition")
        ?.match(/filename="([^"]+)"/i)?.[1] ?? "makenna-child-data.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setProgress(100);
      setComplete(true);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "The data export could not be prepared.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ml-auto space-y-1">
      <ProgressMorphButton
        onClick={() => void download()}
        label="Download my child's data"
        busyLabel="Preparing export…"
        completeLabel="Download ready"
        progress={progress}
        busy={busy}
        completed={complete}
        disabled={busy}
        icon={busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : complete ? (
          <CheckCircle2 className="size-4" aria-hidden />
        ) : (
          <Download className="size-4" aria-hidden />
        )}
        className="border border-card-border px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-foreground/10"
      />
      {error && <p role="alert" className="text-right text-xs text-rose-600">{error}</p>}
    </div>
  );
}
