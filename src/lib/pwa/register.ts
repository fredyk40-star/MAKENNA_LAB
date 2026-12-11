"use client";

type PeriodicSyncRegistration = {
  register(tag: string, options: { minInterval: number }): Promise<void>;
};

type SyncManager = {
  register(tag: string): Promise<void>;
};

type ServiceWorkerRegistrationWithSync = ServiceWorkerRegistration & {
  periodicSync?: PeriodicSyncRegistration;
  sync?: SyncManager;
};

let started = false;
let hadController = false;
let reloadingForUpdate = false;

async function checkForUpdate(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = (await navigator.serviceWorker.getRegistration("/")) as
    | ServiceWorkerRegistrationWithSync
    | undefined;
  if (!registration) return;
  try {
    await registration.update();

    if (registration.periodicSync && "permissions" in navigator) {
      const permission = await navigator.permissions.query({
        name: "periodic-sync" as PermissionName,
      });
      if (permission.state === "granted") {
        await registration.periodicSync.register("makenna-update", {
          minInterval: 12 * 60 * 60 * 1000,
        });
      }
    }
  } catch {
    // Update checks are opportunistic; never break the page when they fail.
  }
}

async function syncPending(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    const queue = await import("./offline-queue");
    await queue.syncPendingQueue();
  } catch {
    // The queue module is optional until a student queues an offline answer.
  }
}

function handleUpdateReady(): void {
  if (!hadController) return;
  window.dispatchEvent(new CustomEvent("makenna:pwa-update-ready"));
}

/** Registers the service worker and keeps the installed app quietly up to date. */
export async function registerPwa(): Promise<void> {
  if (started || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  started = true;

  if (process.env.NODE_ENV !== "production") {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("makenna-lab-pwa-"))
          .map((name) => caches.delete(name)),
      );
    } catch {
      // Development cleanup is best-effort.
    }
    return;
  }

  hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    if (event.data?.type === "UPDATE_READY") handleUpdateReady();
  });

  window.addEventListener("online", () => {
    window.dispatchEvent(new CustomEvent("makenna:connectivity", { detail: { online: true } }));
    void checkForUpdate();
    void syncPending();
  });
  window.addEventListener("offline", () => {
    window.dispatchEvent(new CustomEvent("makenna:connectivity", { detail: { online: false } }));
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    void checkForUpdate();
    void syncPending();
  });
  window.addEventListener("focus", () => {
    void checkForUpdate();
  });
  window.setInterval(() => {
    void checkForUpdate();
    void syncPending();
  }, 15 * 60 * 1000);

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    (window as unknown as { __makennaSwRegistration?: ServiceWorkerRegistration }).__makennaSwRegistration = registration;
    await checkForUpdate();
    await syncPending();
  } catch {
    started = false;
  }
}

export async function applyPwaUpdate(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const reg =
    (window as unknown as { __makennaSwRegistration?: ServiceWorkerRegistration }).__makennaSwRegistration ??
    (await navigator.serviceWorker.getRegistration("/"));
  if (reg?.waiting) {
    reg.waiting.postMessage({ type: "SKIP_WAITING" });
    return;
  }
  await reg?.update().catch(() => undefined);
  window.location.reload();
}

export async function registerBackgroundSync(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistrationWithSync;
    if (registration.sync) {
      await registration.sync.register("makenna-sync-pending");
    }
  } catch {
    // Not supported; online/focus sync remains.
  }
}
