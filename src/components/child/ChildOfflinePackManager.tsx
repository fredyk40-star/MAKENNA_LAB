"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudDownload, Loader2, WifiOff } from "lucide-react";

import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";

type PackResult = { saved: number; failed: number; total: number };
type PackStatus = { cached: number; total: number; abcReady?: boolean; numbersReady?: boolean };
type WorkerMessage = {
  ok?: boolean;
  result?: PackResult | PackStatus;
  progress?: { completed: number; total: number; saved: number; failed: number };
  type?: string;
};

function isPackResult(value: unknown): value is PackResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<PackResult>;
  return Number.isInteger(result.saved) && Number.isInteger(result.failed) && Number.isInteger(result.total);
}

function isPackStatus(value: unknown): value is PackStatus {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<PackStatus>;
  return Number.isInteger(result.cached) && Number.isInteger(result.total);
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() { return navigator.onLine; }
function getOnlineServerSnapshot() { return true; }

export function ChildOfflinePackManager() {
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [packStatus, setPackStatus] = useState<PackStatus | null>(null);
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
        if (!cancelled && result?.ok && isPackStatus(result.result)) {
          setPackStatus(result.result);
        }
      })
      .catch(() => {
        if (!cancelled) setMessage("Offline downloads are not available in this browser.");
      });

    return () => { cancelled = true; };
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
      const pack = result.result;

      setPackStatus((prev) => ({
        cached: pack.saved,
        total: pack.total,
        abcReady: prev?.abcReady ?? true,
        numbersReady: prev?.numbersReady ?? true,
      }));
      // Refresh status for world readiness flags.
      const statusResult = await sendWorkerMessage(registration.active, { type: "CHILD_PACK_STATUS" });
      if (statusResult?.ok && isPackStatus(statusResult.result)) setPackStatus(statusResult.result);

      setProgress(100);
      setMessage(
        pack.failed === 0
          ? `Ready for offline learning. ${pack.saved} items saved on this device.`
          : `${pack.saved} items saved; ${pack.failed} could not download. Reconnect and try again.`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The learning pack could not be downloaded. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  const fullyReady = Boolean(packStatus?.total) && packStatus?.cached === packStatus?.total;

  return (
    <section className="mx-auto mb-3 grid max-w-3xl gap-3 rounded-2xl border border-card-border bg-card p-4 text-foreground shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold">Offline learning pack</h2>
          <p className="mt-1 text-sm text-foreground/70">
            Save learning pictures and sounds on this device. Your account and progress are not downloaded.
          </p>
        </div>
        <ProgressMorphButton
          onClick={() => void downloadPack()}
          label={fullyReady ? "Update offline pack" : "Download learning pack"}
          busyLabel="Downloading…"
          completeLabel="Offline pack ready"
          progress={progress}
          busy={working}
          completed={!working && fullyReady}
          disabled={!online || working}
          icon={working ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : fullyReady ? (
            <CheckCircle2 className="size-4" aria-hidden />
          ) : (
            <CloudDownload className="size-4" aria-hidden />
          )}
          className="shrink-0 bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110"
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatusPill
          label="ABC World"
          ready={Boolean(packStatus?.abcReady)}
          detail={packStatus?.abcReady ? "Offline ready" : "Not saved yet"}
        />
        <StatusPill
          label="123 World"
          ready={Boolean(packStatus?.numbersReady)}
          detail={packStatus?.numbersReady ? "Offline ready" : "Not saved yet"}
        />
        <StatusPill
          label="Pictures & sounds"
          ready={fullyReady}
          detail={packStatus ? `${packStatus.cached} of ${packStatus.total} saved` : "Checking..."}
        />
      </div>

      {working && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-foreground/65">
            <span>Downloading pack</span>
            <span>{progress}%</span>
          </div>
          <progress
            className="h-2.5 w-full accent-primary"
            value={progress}
            max={100}
            aria-label="Offline pack download progress"
          />
        </div>
      )}

      <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-foreground/65">
        {!online && <WifiOff className="size-3.5 shrink-0" aria-hidden />}
        {online ? (message || "Tap download to save this learning world for offline use.") : "You are offline. Connect to download or update the pack."}
      </p>
    </section>
  );
}

function StatusPill({ label, ready, detail }: { label: string; ready: boolean; detail: string }) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${ready ? "border-emerald-400/25 bg-emerald-500/10" : "border-card-border bg-background/40"}`}>
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className={`inline-flex size-5 items-center justify-center rounded-full text-[11px] ${ready ? "bg-emerald-400/20 text-emerald-200" : "bg-foreground/10 text-foreground/50"}`}>
          {ready ? "✓" : "•"}
        </span>
        {label}
      </p>
      <p className="mt-1 text-xs text-foreground/60">{detail}</p>
    </div>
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
