"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  FileBarChart,
  LayoutDashboard,
  MonitorSmartphone,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

import { CountBadge } from "@/components/shared/CountBadge";

type ParentNavLink = {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon;
};

const LINKS: ParentNavLink[] = [
  { href: "/parent/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/parent/notifications", label: "Notifications", icon: Bell },
  { href: "/parent/children", label: "Children", icon: Users },
  { href: "/parent/child-portal", label: "Child portal", mobileLabel: "Child app", icon: MonitorSmartphone },
  { href: "/parent/progress", label: "Progress", icon: BarChart3 },
  { href: "/parent/reports", label: "Reports", icon: FileBarChart },
  { href: "/parent/ai-settings", label: "AI Tutor", icon: Bot },
  { href: "/parent/settings", label: "Settings", icon: Settings },
];

export function ParentNav({ variant = "pills" }: { variant?: "pills" | "bottom" }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/parent/nav-counts", { credentials: "include", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { counts?: { unreadNotifications?: number } } | null) => {
        if (active && data?.counts) setUnread(data.counts.unreadNotifications ?? 0);
      })
      .catch(() => {
        // Badges are supplementary; navigation still works without counts.
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  if (variant === "bottom") {
    return (
      <nav
        aria-label="Parent portal navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-0.5 border-t border-foreground/10 bg-card/95 px-1.5 pb-[var(--makenna-safe-bottom)] pt-1 backdrop-blur-xl md:hidden"
      >
        {LINKS.map(({ href, label, mobileLabel, icon: Icon }) => {
          const active = pathname === href || (href !== "/parent/children" && pathname.startsWith(`${href}/`)) || (href === "/parent/children" && pathname.startsWith("/parent/children"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-semibold transition sm:text-[11px] ${
                active ? "bg-emerald-400/15 text-emerald-600" : "text-foreground/55 hover:text-foreground"
              }`}
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden />
                {href === "/parent/notifications" && unread > 0 ? (
                  <span className="absolute -right-2 -top-1">
                    <CountBadge count={unread} label="unread notifications" tone="rose" />
                  </span>
                ) : null}
              </span>
              <span className="truncate">{mobileLabel ?? label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Parent portal navigation"
      className="-mx-2 hidden snap-x snap-mandatory gap-2 overflow-x-auto px-2 pb-2 [scrollbar-width:thin] md:flex"
    >
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/parent/children" && pathname.startsWith(`${href}/`)) || (href === "/parent/children" && pathname.startsWith("/parent/children"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 snap-start items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
              active
                ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-600"
                : "border-foreground/10 bg-foreground/5 text-foreground/65 hover:border-foreground/25 hover:text-foreground"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
            {href === "/parent/notifications" && unread > 0 ? <CountBadge count={unread} label="unread notifications" tone="rose" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
