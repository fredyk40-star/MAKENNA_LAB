"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudDownload, Loader2 } from "lucide-react";

import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";

type PackResult = { saved: number; failed: number; total: number };
type WorkerMessage = {
  ok?: boolean;
  result?: PackResult | { cached: number; total: number };
  progress?: { completed: number; total: number; saved: number; failed: number };
  type?: string;
};

function isPackResult(value: unknown): value is PackResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<PackResult>;
  return Number.isInteger(result.saved) && Number.isInteger(result.failed) && Number.isInteger(result.total);
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getOnlineServerSnapshot() {
  return true;
}

export function ChildOfflinePackManager() {
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [packStatus, setPackStatus] = useState<{ cached: number; total: number } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;

    navigator.serviceWorker.ready
      .then((registration) => {
        const worker = registration.active;
        if (!worker || cancelled) return null;
        return sendWorkerMessage(worker, { type: "CHILD_PACK_STATUS" });
      })
      .then((result) => {
        if (!cancelled && result?.ok && result.result && "cached" in result.result) {
          setPackStatus(result.result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMessage("Offline downloads are not available in this browser.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function downloadPack() {
    if (!online || working) return;
    if (!("serviceWorker" in navigator)) {
      setMessage("Offline downloads are not available in this browser.");
      return;
    }

    setWorking(true);
    setProgress(0);
    setMessage("Preparing your learning pack...");

    try {
      const registration = await navigator.serviceWorker.ready;
      if (!registration.active) throw new Error("The offline service is not ready. Please reload and try again.");
      const result = await sendWorkerMessage(registration.active, { type: "PREFETCH_CHILD_PACK" }, (update) => {
        if (update.progress && update.progress.total > 0) {
          setProgress(Math.round((update.progress.completed / update.progress.total) * 100));
          setMessage(`Downloading learning pictures and sounds: ${update.progress.completed} of ${update.progress.total}.`);
        }
      });

      if (!result?.ok || !isPackResult(result.result)) {
        throw new Error("The learning pack could not be downloaded. Please try again.");
      }

      setPackStatus({ cached: result.result.saved, total: result.result.total });
      setProgress(100);
      setMessage(
        result.result.failed === 0
          ? `Ready for offline learning. ${result.result.saved} items saved on this device.`
          : `${result.result.saved} items saved; ${result.result.failed} could not download. Reconnect and try again.`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The learning pack could not be downloaded. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="mx-auto mb-3 grid max-w-3xl gap-2 rounded-xl border border-card-border bg-card p-3 text-foreground shadow-sm sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <h2 className="font-bold">Offline learning pack</h2>
        <p className="text-sm text-foreground/70">
          Save learning pictures and sounds on this device. Your account and progress are not downloaded.
        </p>
        {packStatus && packStatus.total > 0 && (
          <p className="mt-1 text-xs text-foreground/60">
            {packStatus.cached === packStatus.total
              ? "Learning pack is saved on this device."
              : `${packStatus.cached} of ${packStatus.total} learning items saved.`}
          </p>
        )}
      </div>
      <ProgressMorphButton
        onClick={() => void downloadPack()}
        label={packStatus && packStatus.total > 0 && packStatus.cached === packStatus.total
          ? "Update offline pack"
          : "Download learning pack"}
        busyLabel="Downloading…"
        completeLabel="Offline pack ready"
        progress={progress}
        busy={working}
        completed={!working && Boolean(packStatus?.total) && packStatus?.cached === packStatus?.total}
        disabled={!online || working}
        icon={working ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : packStatus?.total && packStatus.cached === packStatus.total ? (
          <CheckCircle2 className="size-4" aria-hidden />
        ) : (
          <CloudDownload className="size-4" aria-hidden />
        )}
        className="shrink-0 bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110"
      />
      {working && (
        <progress
          className="h-2 w-full accent-primary sm:col-span-2"
          value={progress}
          max={100}
          aria-label="Offline pack download progress"
        />
      )}
      <p role="status" aria-live="polite" className="text-xs text-foreground/65 sm:col-span-2">
        {online ? message : "You are offline. Connect to download or update the pack."}
      </p>
    </section>
  );
}

function sendWorkerMessage(
  worker: ServiceWorker,
  message: { type: string },
  onMessage?: (data: WorkerMessage) => void,
): Promise<WorkerMessage | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => {
      channel.port1.close();
      resolve(null);
    }, 120_000);
    channel.port1.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const data = event.data;
      if (data.type === "CHILD_PACK_PROGRESS") {
        onMessage?.(data);
        return;
      }
      window.clearTimeout(timeout);
      channel.port1.close();
      resolve(data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}
