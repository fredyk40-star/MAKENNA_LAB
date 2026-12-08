"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, CircleAlert, Info, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info" | "celebrate";

type Toast = {
  id: number;
  tone: ToastTone;
  message: string;
};

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  celebrate: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);
const TOAST_DURATION_MS = 5000;
const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, number>());
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setToasts((current) => {
        const next = [...current, { id, tone, message }];
        const overflow = next.length - MAX_VISIBLE;
        if (overflow > 0) {
          for (const dropped of next.slice(0, overflow)) {
            const timer = timers.current.get(dropped.id);
            if (timer !== undefined) {
              window.clearTimeout(timer);
              timers.current.delete(dropped.id);
            }
          }
          return next.slice(overflow);
        }
        return next;
      });
      const timer = window.setTimeout(() => dismiss(id), TOAST_DURATION_MS);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      for (const timer of active.values()) window.clearTimeout(timer);
      active.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
      celebrate: (message) => push("celebrate", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+5.5rem)] z-[90] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:items-end"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.tone === "success"
              ? CheckCircle2
              : toast.tone === "error"
                ? CircleAlert
                : toast.tone === "celebrate"
                  ? Sparkles
                  : Info;
          return (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className={cn(
                "animate-slide-up pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-2xl shadow-black/40 backdrop-blur-xl",
                toast.tone === "success" && "border-emerald-400/30 bg-emerald-950/90 text-white",
                toast.tone === "error" && "border-rose-400/30 bg-rose-950/90 text-white",
                toast.tone === "info" && "border-sky-400/30 bg-sky-950/90 text-white",
                toast.tone === "celebrate" && "border-amber-300/60 bg-gradient-to-r from-amber-500/95 to-orange-500/95 font-semibold text-white",
              )}
            >
              <Icon
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  toast.tone === "success" && "text-emerald-300",
                  toast.tone === "error" && "text-rose-300",
                  toast.tone === "info" && "text-sky-300",
                  toast.tone === "celebrate" && "text-amber-100",
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 break-words leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-full p-0.5 text-white/75 transition hover:bg-white/15 hover:text-white"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return value;
}
