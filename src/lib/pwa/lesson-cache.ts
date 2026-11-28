"use client";

/** Requests the service worker to store an approved lesson and its public illustrations. */

type WorkerResult = { ok?: boolean; result?: unknown };

async function sendWorkerMessage(message: Record<string, unknown>): Promise<WorkerResult | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.ready;
  const worker = registration.active;
  if (!worker) return null;

  return await new Promise<WorkerResult | null>((resolve) => {
    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => resolve(null), 15_000);
    channel.port1.onmessage = (event: MessageEvent<WorkerResult>) => {
      window.clearTimeout(timeout);
      resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

export async function cacheLessonForOffline(lessonId: string): Promise<boolean> {
  const result = await sendWorkerMessage({ type: "PREFETCH_LESSON", lessonId });
  return Boolean(result?.ok && result.result === true);
}

export async function cacheLessonAssets(assets: string[]): Promise<number> {
  if (assets.length === 0) return 0;
  const result = await sendWorkerMessage({ type: "PREFETCH_ASSETS", assets });
  return typeof result?.result === "number" ? result.result : 0;
}
