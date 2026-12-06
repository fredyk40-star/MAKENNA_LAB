"use client";

type PeriodicSyncRegistration = {
  register(tag: string, options: { minInterval: number }): Promise<void>;
};

type ServiceWorkerRegistrationWithPeriodicSync = ServiceWorkerRegistration & {
  periodicSync?: PeriodicSyncRegistration;
};

let started = false;
let refreshing = false;
// A first install claims the page and fires `controllerchange`. Reloading then
// would interrupt whatever the visitor is doing, so only updates reload.
let hadController = false;

async function checkForUpdate(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = (await navigator.serviceWorker.getRegistration("/")) as
    | ServiceWorkerRegistrationWithPeriodicSync
    | undefined;
  if (!registration) return;
  try {
    await registration.update();
    registration.waiting?.postMessage({ type: "SKIP_WAITING" });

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
  if (refreshing) return;
  refreshing = true;
  window.dispatchEvent(new CustomEvent("makenna:pwa-update-ready"));
  if (
    hadController &&
    navigator.onLine &&
    !sessionStorage.getItem("makenna:pwa-syncing")
  ) {
    window.location.reload();
  }
}

/** Registers the service worker and keeps the installed app quietly up to date. */
export async function registerPwa(): Promise<void> {
  if (started || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  started = true;

  if (process.env.NODE_ENV !== "production") {
    // The dev worker caches unhashed /_next/static chunks cache-first, so a
    // stale bundle can keep serving old UI (including the old modal stacking)
    // long after a fix. Never run it outside production, and clear what earlier
    // dev sessions left behind.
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
  navigator.serviceWorker.addEventListener("controllerchange", handleUpdateReady);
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
    await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    await checkForUpdate();
    await syncPending();
  } catch {
    started = false;
  }
}
