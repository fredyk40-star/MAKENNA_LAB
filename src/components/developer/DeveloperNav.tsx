"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  Coins,
  Gamepad2,
  Gauge,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  ListChecks,
  MessageSquare,
  Network,
  PenLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";

import { CountBadge } from "@/components/shared/CountBadge";
import { RailSection, useRailCollapsed } from "@/components/layout/PortalSidebar";
import { developerNav } from "@/lib/developer/ui-config";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  Activity,
  BadgeCheck,
  Coins,
  LayoutDashboard,
  Users,
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Library,
  Sparkles,
  ClipboardCheck,
  Bot,
  Gauge,
  HelpCircle,
  Gamepad2,
  ListChecks,
  Trophy,
  Award,
  BarChart3,
  Bell,
  MessageSquare,
  ScrollText,
  Settings,
  Network,
  PenLine,
  Upload,
};

/**
 * The developer area has 31 destinations, which is unreadable as one flat list.
 * Sections follow the order entries appear in `developerNav`.
 */
const SECTIONS = [
  { label: "Overview", hrefs: ["/developer/dashboard"] },
  { label: "People & access", hrefs: ["/developer/users", "/developer/students", "/developer/roles"] },
  {
    label: "Curriculum",
    hrefs: [
      "/developer/curriculum",
      "/developer/curriculum/taxonomy",
      "/developer/curriculum/import",
      "/developer/subjects",
      "/developer/content-coverage",
      "/developer/alphabet",
    ],
  },
  {
    label: "Lessons & AI",
    hrefs: [
      "/developer/lessons",
      "/developer/lessons/builder",
      "/developer/ai-studio",
      "/developer/ai-review",
      "/developer/ai-tutor",
      "/developer/ai-evaluation",
    ],
  },
  {
    label: "Practice",
    hrefs: [
      "/developer/quizzes",
      "/developer/quizzes/builder",
      "/developer/games",
      "/developer/game-questions",
    ],
  },
  {
    label: "Rewards",
    hrefs: [
      "/developer/achievements",
      "/developer/badges",
      "/developer/reward-rules",
      "/developer/certificate-templates",
      "/developer/certificates",
    ],
  },
  {
    label: "Insights & alerts",
    hrefs: [
      "/developer/analytics",
      "/developer/notifications",
      "/developer/support",
      "/developer/audit-logs",
      "/developer/telemetry",
    ],
  },
  { label: "System", hrefs: ["/developer/settings"] },
];

type NavCounts = {
  pendingDeletionRequests: number;
  aiPendingReview: number;
  unresolvedSafetyEvents: number;
  unreadNotifications: number;
  unreadSupportMessages: number;
  draftLessons: number;
  pendingChildRequests: number;
  auditLogsTotal: number;
};

function badgeFor(
  href: string,
  counts: NavCounts | null,
): { count: number; label: string; tone: "rose" | "amber" | "sky" } | null {
  if (!counts) return null;
  if (href === "/developer/users" && counts.pendingDeletionRequests > 0) {
    return { count: counts.pendingDeletionRequests, label: "pending deletion requests", tone: "rose" };
  }
  if (href === "/developer/students" && counts.pendingChildRequests > 0) {
    return { count: counts.pendingChildRequests, label: "pending child account requests", tone: "amber" };
  }
  if (href === "/developer/lessons" && counts.draftLessons > 0) {
    return { count: counts.draftLessons, label: "draft lessons", tone: "amber" };
  }
  if (href === "/developer/ai-review") {
    const count = counts.aiPendingReview + counts.unresolvedSafetyEvents;
    if (count > 0) return { count, label: "items awaiting AI review", tone: "sky" };
  }
  if (href === "/developer/notifications" && counts.unreadNotifications > 0) {
    return { count: counts.unreadNotifications, label: "unread notifications", tone: "rose" };
  }
  if (href === "/developer/support" && counts.unreadSupportMessages > 0) {
    return { count: counts.unreadSupportMessages, label: "new support messages", tone: "sky" };
  }
  return null;
}

export function DeveloperNav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();
  const collapsed = useRailCollapsed();
  const [counts, setCounts] = useState<NavCounts | null>(null);
  const mobileNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (variant !== "mobile") return;
    mobileNavRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [pathname, variant]);

  useEffect(() => {
    let active = true;
    function refreshCounts() {
      fetch("/api/developer/nav-counts", { credentials: "include", cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { counts?: NavCounts } | null) => {
          if (active && data?.counts) setCounts(data.counts);
        })
        .catch(() => {
          // Badges are supplementary; navigation still works without counts.
        });
    }
    refreshCounts();
    window.addEventListener("makenna:support-read", refreshCounts);
    return () => {
      active = false;
      window.removeEventListener("makenna:support-read", refreshCounts);
    };
  }, [pathname]);

  if (variant === "mobile") {
    return (
      <nav
        ref={mobileNavRef}
        aria-label="Developer navigation"
        className="flex gap-2 overflow-x-auto border-t border-foreground/10 bg-background/95 px-3 pt-2 pb-[calc(0.5rem+var(--makenna-safe-bottom))] backdrop-blur-xl lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {developerNav.map((link) => {
          const Icon = icons[link.icon] ?? LayoutDashboard;
          const active = pathname === link.href;
          const badge = badgeFor(link.href, counts);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition",
                active
                  ? "border-primary/40 bg-primary/15 text-foreground"
                  : "border-foreground/10 bg-foreground/5 text-foreground/60",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{link.label}</span>
              {badge ? <CountBadge {...badge} /> : null}
            </Link>
          );
        })}
      </nav>
    );
  }

  function renderLink(link: (typeof developerNav)[number]) {
    const Icon = icons[link.icon] ?? LayoutDashboard;
    const active = pathname === link.href;
    const badge = badgeFor(link.href, counts);
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? link.label : undefined}
        title={collapsed ? link.label : undefined}
        className={cn(
          "flex items-center gap-3 rounded-xl text-sm font-medium transition",
          collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2.5",
          active
            ? "bg-linear-to-r from-primary/20 to-primary/5 text-foreground ring-1 ring-primary/25"
            : "text-foreground/55 hover:bg-foreground/5 hover:text-foreground",
        )}
      >
        <span className="relative shrink-0">
          <Icon className="size-4" aria-hidden />
          {collapsed && badge ? (
            <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-rose-500" aria-hidden />
          ) : null}
        </span>
        {!collapsed && <span className="min-w-0 flex-1 truncate">{link.label}</span>}
        {!collapsed && badge ? <CountBadge {...badge} /> : null}
      </Link>
    );
  }

  return (
    <nav aria-label="Developer navigation">
      {SECTIONS.map((section) => {
        const sectionLinks = section.hrefs
          .map((href) => developerNav.find((link) => link.href === href))
          .filter((link): link is (typeof developerNav)[number] => Boolean(link));
        if (sectionLinks.length === 0) return null;
        return (
          <RailSection key={section.label} label={section.label}>
            {sectionLinks.map(renderLink)}
          </RailSection>
        );
      })}
    </nav>
  );
}
