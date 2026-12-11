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
  Menu,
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
  X,
  type LucideIcon,
} from "lucide-react";

import { CountBadge } from "@/components/shared/CountBadge";
import { PortalThemePicker } from "@/components/shared/PortalThemePicker";
import { useNavBadgeCounts } from "@/hooks/use-nav-badge-counts";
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
  unreadSupportChats?: number;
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
  if (href === "/developer/support") {
    const supportCount = counts.unreadSupportMessages + (counts.unreadSupportChats ?? 0);
    if (supportCount > 0) return { count: supportCount, label: "new support messages", tone: "sky" };
  }
  return null;
}

/**
 * Phone tab bar. Four highest-traffic destinations plus a "More" sheet that
 * holds every other section, mirroring the parent and student portals.
 */
const BOTTOM_TABS = [
  { href: "/developer/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/developer/users", label: "Users", icon: Users },
  { href: "/developer/curriculum", label: "Content", icon: BookOpen },
  { href: "/developer/support", label: "Inbox", icon: MessageSquare },
] as const;

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DeveloperNav({ variant = "sidebar" }: { variant?: "sidebar" | "bottom" }) {
  const pathname = usePathname();
  const collapsed = useRailCollapsed();
  const [moreOpen, setMoreOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);
  const counts = useNavBadgeCounts<NavCounts>({
    url: "/api/developer/nav-counts",
    select: (data) => {
      const next = (data as { counts?: NavCounts } | null)?.counts;
      return next ?? null;
    },
    events: ["makenna:support-read", "makenna:developer-notifications-read", "makenna:notifications-read"],
    refreshKey: pathname,
  });
  // Close the phone "More" sheet whenever the route changes. Adjusting state
  // during render is React's recommended alternative to a reset effect.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (moreOpen) setMoreOpen(false);
  }

  useEffect(() => {
    if (!moreOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      // The theme picker renders in a portal outside this sheet; presses there
      // must not dismiss the sheet before the option's click fires.
      if (target instanceof Element && target.closest("[data-portal-theme-picker]")) return;
      if (morePanelRef.current?.contains(target) || moreButtonRef.current?.contains(target)) return;
      setMoreOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [moreOpen]);

  if (variant === "bottom") {
    const primaryHrefs = new Set<string>(BOTTOM_TABS.map((tab) => tab.href));
    const moreLinks = developerNav.filter((link) => !primaryHrefs.has(link.href));
    const moreActive = moreLinks.some((link) => isActivePath(pathname, link.href));
    const moreBadgeTotal = moreLinks.reduce(
      (total, link) => total + (badgeFor(link.href, counts)?.count ?? 0),
      0,
    );

    return (
      <nav
        aria-label="Developer navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-0.5 border-t border-foreground/10 bg-card/95 px-1.5 pb-[var(--makenna-safe-bottom)] pt-1 backdrop-blur-xl md:hidden"
      >
        {moreOpen && (
          <div
            ref={morePanelRef}
            id="developer-mobile-more"
            role="dialog"
            aria-modal="true"
            aria-label="All developer sections"
            className="absolute inset-x-2 bottom-full mb-2 max-h-[70vh] overflow-y-auto overscroll-contain rounded-2xl border border-card-border bg-surface p-2 shadow-2xl shadow-black/30 backdrop-blur-xl [scrollbar-width:thin]"
          >
            {SECTIONS.map((section) => {
              const sectionLinks = section.hrefs
                .filter((href) => !primaryHrefs.has(href))
                .map((href) => developerNav.find((link) => link.href === href))
                .filter((link): link is (typeof developerNav)[number] => Boolean(link));
              if (sectionLinks.length === 0) return null;
              return (
                <div key={section.label} className="mb-1 last:mb-0">
                  <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground/40">
                    {section.label}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {sectionLinks.map((link) => {
                      const Icon = icons[link.icon] ?? LayoutDashboard;
                      const active = pathname === link.href;
                      const badge = badgeFor(link.href, counts);
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setMoreOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 text-xs font-medium transition active:scale-95",
                            active
                              ? "border-primary/40 bg-primary/15 text-foreground"
                              : "border-card-border bg-card text-foreground hover:bg-surface",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{link.label}</span>
                          {badge ? <CountBadge {...badge} /> : null}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div className="mt-2 flex items-center justify-between border-t border-card-border px-2 pt-3">
              <span className="text-sm font-medium text-foreground/75">Theme</span>
              <PortalThemePicker role="developer" menuPlacement="up" />
            </div>
          </div>
        )}

        {BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isActivePath(pathname, tab.href);
          const badge = badgeFor(tab.href, counts);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-semibold transition sm:text-[11px]",
                active ? "bg-primary/15 text-foreground" : "text-foreground/55 hover:text-foreground",
              )}
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden />
                {badge ? (
                  <span className="absolute -right-2 -top-1">
                    <CountBadge {...badge} />
                  </span>
                ) : null}
              </span>
              <span className="truncate">{tab.label}</span>
            </Link>
          );
        })}

        <button
          ref={moreButtonRef}
          type="button"
          onClick={() => setMoreOpen((value) => !value)}
          aria-expanded={moreOpen}
          aria-controls={moreOpen ? "developer-mobile-more" : undefined}
          className={cn(
            "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-semibold transition sm:text-[11px]",
            moreActive || moreOpen ? "bg-primary/15 text-foreground" : "text-foreground/55",
          )}
        >
          <span className="relative">
            {moreOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            {!moreOpen && moreBadgeTotal > 0 ? (
              <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-rose-500 ring-2 ring-card" aria-hidden />
            ) : null}
          </span>
          <span>More</span>
        </button>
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
