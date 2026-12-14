"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Download, WifiOff } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

function subscribeToOnline(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function subscribeToStandalone(callback: () => void): () => void {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function isStandaloneApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getStandaloneSnapshot(): boolean {
  return isStandaloneApp();
}

function subscribeToStaticSnapshot(): () => void {
  return () => {};
}

function getIosSnapshot(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function getServiceWorkerSupportSnapshot(): boolean {
  return "serviceWorker" in navigator;
}

function hasDeveloperController(): boolean {
  return navigator.serviceWorker.controller?.scriptURL.endsWith("/developer/sw.js") ?? false;
}

export function DeveloperPwaRuntime({ children }: { children: React.ReactNode }) {
  const online = useSyncExternalStore(subscribeToOnline, getOnlineSnapshot, () => true);
  const standalone = useSyncExternalStore(subscribeToStandalone, getStandaloneSnapshot, () => false);
  const iosInstallHint = useSyncExternalStore(subscribeToStaticSnapshot, getIosSnapshot, () => false);
  const serviceWorkerSupported = useSyncExternalStore(
    subscribeToStaticSnapshot,
    getServiceWorkerSupportSnapshot,
    () => true,
  );
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [dismissedIosHint, setDismissedIosHint] = useState(false);
  const [registrationError, setRegistrationError] = useState(false);
  const [registrationAttempt, setRegistrationAttempt] = useState(0);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    if (!standalone || !online) return;

    const startedAt = performance.now();
    let hideTimer = 0;
    let frame = 0;

    function updateProgress(now: number) {
      const next = Math.min(92, Math.round(((now - startedAt) / 850) * 92));
      setProgress(next);
      if (next < 92) {
        frame = window.requestAnimationFrame(updateProgress);
        return;
      }
      hideTimer = window.setTimeout(() => {
        setProgress(100);
        setSplashDone(true);
      }, reducedMotion ? 0 : 180);
    }

    frame = window.requestAnimationFrame(updateProgress);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(hideTimer);
    };
  }, [online, reducedMotion, standalone]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!serviceWorkerSupported) return;

    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let hadDeveloperController = hasDeveloperController();
    let reloading = false;

    async function checkForUpdate() {
      if (!registration || !navigator.onLine) return;
      try {
        await registration.update();
      } catch {
        if (navigator.onLine) setRegistrationError(true);
      }
    }

    function onControllerChange() {
      const currentIsDeveloper = hasDeveloperController();
      if (hadDeveloperController && currentIsDeveloper && !reloading) {
        reloading = true;
        window.location.reload();
      }
      hadDeveloperController = currentIsDeveloper;
    }

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    window.addEventListener("online", checkForUpdate);
    window.addEventListener("focus", checkForUpdate);

    void navigator.serviceWorker
      .register("/developer/sw.js", { scope: "/developer/", updateViaCache: "none" })
      .then((result) => {
        if (!active) return;
        registration = result;
        setRegistrationError(false);
        void checkForUpdate();
      })
      .catch(() => {
        if (active) setRegistrationError(true);
      });

    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("online", checkForUpdate);
      window.removeEventListener("focus", checkForUpdate);
    };
  }, [registrationAttempt, serviceWorkerSupported]);

  const splashVisible = standalone && online && !splashDone;
  const showInstallHint = iosInstallHint && !standalone && !dismissedIosHint && online;

  return (
    <>
      {children}

      {(registrationError || !serviceWorkerSupported) && online && process.env.NODE_ENV === "production" && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+1rem)] z-[105] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-400/30 bg-slate-950/95 px-4 py-3 text-sm text-white shadow-2xl"
        >
          <span className="flex-1">PWA updates are unavailable. The online portal still works.</span>
          <button
            type="button"
            onClick={() => setRegistrationAttempt((attempt) => attempt + 1)}
            className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-950"
          >
            Retry
          </button>
        </div>
      )}

      {showInstallHint && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+1rem)] z-[100] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-white/15 bg-slate-950/95 px-4 py-3 text-sm text-white shadow-2xl"
        >
          <Download className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
          <p className="flex-1 leading-relaxed">
            Install Makenna Dev: in Safari, tap Share, then choose Add to Home Screen.
          </p>
          <button
            type="button"
            onClick={() => setDismissedIosHint(true)}
            aria-label="Dismiss install instructions"
            className="rounded-full px-2 py-1 text-white/70 hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      {!online && (
        <div
          role="alert"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/95 p-6 text-center text-white backdrop-blur-xl"
        >
          <div className="max-w-sm">
            <WifiOff className="mx-auto size-10 text-amber-300" aria-hidden />
            <h1 className="mt-5 text-2xl font-bold">Internet connection required</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Makenna Dev is online-only. Reconnect to continue using the developer workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-11 rounded-full bg-white px-6 text-sm font-semibold text-slate-950"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {splashVisible && online && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-slate-950 px-6 pb-[var(--makenna-safe-bottom)] pt-[var(--makenna-safe-top)] text-center text-white"
        >
          <motion.div
            animate={
              reducedMotion
                ? undefined
                : {
                    borderRadius: [
                      "38% 62% 65% 35% / 45% 45% 55% 55%",
                      "54% 46% 38% 62% / 54% 36% 64% 46%",
                      "42% 58% 55% 45% / 38% 58% 42% 62%",
                    ],
                    scale: [0.96, 1.04, 1],
                    rotate: [0, 3, 0],
                  }
            }
            transition={{ duration: 1.3, ease: "easeInOut" }}
            className="relative size-32 overflow-hidden shadow-[0_0_70px_rgba(212,175,55,0.2)]"
          >
            <Image
              src="/developer/icons/icon-512.png"
              alt="MAKENNA LAB Developer"
              fill
              priority
              sizes="128px"
              className="object-cover"
            />
          </motion.div>
          <p className="mt-7 text-lg font-semibold tracking-wide">Makenna Dev</p>
          <p className="mt-2 text-sm text-white/60">Opening secure workspace…</p>
          <div
            className="mt-7 h-2 w-56 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-label="Loading developer workspace"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <motion.div
              animate={{
                width: `${progress}%`,
                borderRadius:
                  progress >= 80
                    ? "999px"
                    : "48% 52% 38% 62% / 45% 54% 46% 55%",
              }}
              transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }}
              className="h-full bg-linear-to-r from-amber-300 via-yellow-200 to-emerald-300"
            />
          </div>
        </div>
      )}
    </>
  );
}
