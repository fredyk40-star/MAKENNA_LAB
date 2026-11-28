"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Share2, Smartphone } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Cross-platform home-screen install guidance, including iOS ShareSheet steps. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (standalone) setInstalled(true);
      setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
    });

    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setDeferred(null);
      setInstalled(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null);
    if (choice.outcome === "accepted") setInstalled(true);
  }

  if (installed) {
    return (
      <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5 text-sm text-emerald-100">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="size-4" aria-hidden /> MAKENNA LAB is installed.
        </p>
        <p className="mt-2 text-emerald-100/70">
          Launch it from your home screen to open the student sign-in screen.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {deferred && (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700"
        >
          <Download className="size-4" aria-hidden /> Add MAKENNA LAB to home screen
        </button>
      )}

      {isIOS ? (
        <ol className="list-none space-y-3 text-sm text-foreground/75">
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">1</span>
            Tap the Share button <Share2 className="inline size-4 text-emerald-300" aria-hidden /> in Safari.
          </li>
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">2</span>
            Choose <strong className="font-semibold text-foreground">Add to Home Screen</strong>.
          </li>
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">3</span>
            Tap <strong className="font-semibold text-foreground">Add</strong>. The app opens to student sign-in.
          </li>
        </ol>
      ) : (
        <ol className="list-none space-y-3 text-sm text-foreground/75">
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">1</span>
            Open this page in Chrome or Edge on your device.
          </li>
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">2</span>
            Use the browser menu and choose <strong className="font-semibold text-foreground">Install app</strong> or <strong className="font-semibold text-foreground">Add to Home screen</strong>.
          </li>
          <li className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold text-foreground">3</span>
            Confirm the install. Home-screen launches open student sign-in.
          </li>
        </ol>
      )}

      <p className="flex items-start gap-2 rounded-xl border border-foreground/10 bg-black/20 p-4 text-xs leading-relaxed text-foreground/55">
        <Smartphone className="mt-0.5 size-4 shrink-0 text-sky-300" aria-hidden />
        Saved lessons, illustrations and answers waiting to sync stay available offline. Passwords, PINs, parent and developer data are never stored by the app shell.
      </p>
    </div>
  );
}
