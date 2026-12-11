"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useOfflineSync } from "@/hooks/useOfflineSync";
import { playChildFeedback } from "@/lib/child-feedback";
import { cn } from "@/lib/utils";

export function ChildTabBar() {
  const pathname = usePathname();
  const { syncState } = useOfflineSync();

  if (pathname === "/child/login") return null;

  const inNumbersWorld = pathname.startsWith("/child/123-numbers");
  const rewardsHref = inNumbersWorld ? "/child/123-numbers/rewards" : "/child/abc-learning/rewards";
  const progressHref = inNumbersWorld ? "/child/123-numbers/progress" : "/child/abc-learning/progress";

  const tabs = [
    { href: "/child/abc-learning", label: "ABC", icon: "🔤", matchPrefix: "/child/abc-learning" },
    { href: "/child/123-numbers", label: "123", icon: "🔢", matchPrefix: "/child/123-numbers" },
    { href: "/child/discovery", label: "Explore", icon: "🌍", matchPrefix: "/child/discovery" },
    { href: rewardsHref, label: "Rewards", icon: "🏅", matchPrefix: rewardsHref },
    {
      href: progressHref,
      label: "Progress",
      icon: "📊",
      matchPrefix: progressHref,
      badge: syncState.pending > 0 ? syncState.pending : 0,
    },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 flex min-h-16 items-stretch justify-around gap-0.5 border-t border-card-border bg-background/95 px-1 pb-[var(--makenna-safe-bottom)] pt-1 shadow-2xl shadow-black/25 backdrop-blur-xl md:hidden"
      aria-label="Child portal main navigation"
    >
      {tabs.map((tab) => {
        const isRewardOrProgress = tab.label === "Rewards" || tab.label === "Progress";
        const isActive = isRewardOrProgress
          ? pathname === tab.href || pathname.startsWith(tab.href + "/")
          : (pathname === tab.matchPrefix || pathname.startsWith(tab.matchPrefix + "/")) &&
            !pathname.startsWith(rewardsHref) &&
            !pathname.startsWith(progressHref);

        return (
          <Link
            key={tab.label}
            href={tab.href}
            onClick={() => playChildFeedback("tap")}
            className={cn(
              "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-all duration-200",
              isActive
                ? "scale-105 text-primary"
                : "text-foreground/60 hover:text-foreground active:scale-95",
            )}
            aria-current={isActive ? "page" : undefined}
          >
            {isActive && (
              <span
                className="absolute -top-0.5 left-1/2 h-1.5 w-6 -translate-x-1/2 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
            <span className="relative text-xl leading-none" aria-hidden="true">
              {tab.icon}
              {tab.badge ? (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {tab.badge}
                </span>
              ) : null}
            </span>
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
