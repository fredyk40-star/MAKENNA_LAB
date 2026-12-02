"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

import { playChildFeedback } from "@/lib/child-feedback";

/** Bell with an unread badge for the child portal. */
export function ChildNotificationsBell() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;

    function refresh() {
      fetch("/api/student/notifications/count", {
        credentials: "include",
        cache: "no-store",
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { count?: number } | null) => {
          if (active && data) setCount(Number(data.count ?? 0));
        })
        .catch(() => {
          // The bell is supplementary; navigation still works without a count.
        });
    }

    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("makenna:notifications-read", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("makenna:notifications-read", refresh);
    };
  }, [pathname]);

  return (
    <Link
      href="/child/notifications"
      onClick={() => playChildFeedback("tap")}
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      title="Notifications"
      className="relative inline-flex min-h-10 items-center justify-center rounded-full border border-card-border bg-background/60 px-3 py-1.5 text-foreground/80 transition hover:bg-foreground/10"
    >
      <Bell className="size-4" aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
