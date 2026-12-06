"use client";

/**
 * Asks the service worker to forget authenticated child pages on sign-out.
 *
 * Child learning pages are cached for offline use, but they include the
 * child's name and avatar. Removing them on logout means the next learner on a
 * shared device cannot open the previous child's page from the offline cache.
 * Shared shell pages, saved lessons and public media are left alone.
 */
export async function clearCachedChildPages(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active;
    if (!worker) return;

    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(resolve, 3_000);
      channel.port1.onmessage = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      worker.postMessage({ type: "CLEAR_CHILD_PAGES" }, [channel.port2]);
    });
  } catch {
    // Cache cleanup is best-effort; signing out must always continue.
  }
}
