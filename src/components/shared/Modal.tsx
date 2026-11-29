"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribeNever = () => () => {};

/**
 * Dialog overlay rendered at document.body.
 *
 * Portal shells apply z-index, backdrop-blur and transforms to their content
 * wrappers, which creates stacking contexts. A `fixed inset-0 z-50` dialog
 * placed inside one of those wrappers can never rise above the site header
 * (`z-50`) — the navbar then cuts across the top of the dialog. Portalling to
 * the body escapes those ancestors, and z-[100] sits above both the header and
 * the toast layer (z-[90]).
 */
export function Modal({
  children,
  onClose,
  labelledBy,
}: {
  children: ReactNode;
  onClose?: () => void;
  labelledBy?: string;
}) {
  // Client-only portal target: React hydrates with the server snapshot (false)
  // and then switches to the client snapshot (true) without an effect render.
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!mounted) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted || !onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mounted, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/70 p-4 py-8 backdrop-blur-xs sm:p-6 sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <div className="my-auto flex w-full justify-center">{children}</div>
    </div>,
    document.body,
  );
}
