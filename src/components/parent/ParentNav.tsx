"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  FileBarChart,
  LayoutDashboard,
  Menu,
  MonitorSmartphone,
  Settings,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { CountBadge } from "@/components/shared/CountBadge";
import { PortalThemePicker } from "@/components/shared/PortalThemePicker";
import { useNavBadgeCounts } from "@/hooks/use-nav-badge-counts";
import { RailSection, useRailCollapsed } from "@/components/layout/PortalSidebar";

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

const MOBILE_PRIMARY = ["/parent/dashboard", "/parent/notifications", "/parent/children", "/parent/progress"];

const SECTIONS = [
  {
    label: "Family",
    hrefs: ["/parent/dashboard", "/parent/notifications", "/parent/children", "/parent/child-portal"],
  },
  { label: "Progress", hrefs: ["/parent/progress", "/parent/reports"] },
  { label: "Settings", hrefs: ["/parent/ai-settings", "/parent/settings"] },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Parent navigation. `sidebar` is the persistent rail used from tablet width
 * up (matching the other portals) and `bottom` is the phone tab bar.
 */
export function ParentNav({ variant = "sidebar" }: { variant?: "sidebar" | "bottom" }) {
  const pathname = usePathname();
  const collapsed = useRailCollapsed();
  const [moreOpen, setMoreOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);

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
      // The theme picker is portaled to the body; presses inside it must not
      // dismiss this sheet before the option's click fires.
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
  const unread =
    useNavBadgeCounts<number>({
      url: "/api/parent/nav-counts",
      select: (data) => {
        const counts = (data as { counts?: { unreadNotifications?: number } } | null)?.counts;
        return typeof counts?.unreadNotifications === "number" ? counts.unreadNotifications : 0;
      },
      events: ["makenna:notifications-read", "makenna:parent-notifications-read"],
      refreshKey: pathname,
    }) ?? 0;

  if (variant === "bottom") {
    const primary = LINKS.filter(({ href }) => MOBILE_PRIMARY.includes(href));
    const moreLinks = LINKS.filter(({ href }) => !MOBILE_PRIMARY.includes(href));
    const moreActive = moreLinks.some(({ href }) => isActive(pathname, href));

    return (
      <nav
        aria-label="Parent portal navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-0.5 border-t border-foreground/10 bg-card/95 px-1.5 pb-[var(--makenna-safe-bottom)] pt-1 backdrop-blur-xl md:hidden"
      >
        {moreOpen && (
          <div
            ref={morePanelRef}
            id="parent-mobile-more"
            role="dialog"
            aria-modal="false"
            aria-label="More parent sections"
            className="absolute inset-x-2 bottom-full mb-2 rounded-2xl border border-card-border bg-surface shadow-2xl shadow-black/25 backdrop-blur-xl"
          >
            <div className="grid grid-cols-2 gap-1.5 p-2">
              {moreLinks.map(({ href, label, mobileLabel, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition active:scale-95 ${
                      active
                        ? "border-primary/40 bg-primary/15 text-foreground"
                        : "border-card-border bg-card text-foreground hover:bg-surface"
                    }`}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{mobileLabel ?? label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-card-border px-4 py-2.5">
              <span className="text-sm font-medium text-foreground/75">Theme</span>
              <PortalThemePicker role="parent" menuPlacement="up" />
            </div>
          </div>
        )}

        {primary.map(({ href, label, mobileLabel, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-semibold transition sm:text-[11px] ${
                active ? "bg-primary/15 text-foreground" : "text-foreground/55 hover:text-foreground"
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

        <button
          ref={moreButtonRef}
          type="button"
          onClick={() => setMoreOpen((value) => !value)}
          aria-expanded={moreOpen}
          aria-controls={moreOpen ? "parent-mobile-more" : undefined}
          className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-semibold transition sm:text-[11px] ${
            moreActive || moreOpen ? "bg-primary/15 text-foreground" : "text-foreground/55"
          }`}
        >
          <span className="relative">
            {moreOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </span>
          <span>More</span>
        </button>
      </nav>
    );
  }

  function renderLink({ href, label, icon: Icon }: ParentNavLink) {
    const active = isActive(pathname, href);
    const badge = href === "/parent/notifications" && unread > 0 ? unread : 0;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        title={collapsed ? label : undefined}
        className={`flex items-center gap-3 rounded-xl text-sm font-medium transition ${
          collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2.5"
        } ${
          active
            ? "bg-linear-to-r from-primary/20 to-primary/5 text-foreground ring-1 ring-primary/25"
            : "text-foreground/55 hover:bg-foreground/5 hover:text-foreground"
        }`}
      >
        <span className="relative shrink-0">
          <Icon className="size-4" aria-hidden />
          {collapsed && badge > 0 ? (
            <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-rose-500" aria-hidden />
          ) : null}
        </span>
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {!collapsed && badge > 0 ? <CountBadge count={badge} label="unread notifications" tone="rose" /> : null}
      </Link>
    );
  }

  return (
    <nav aria-label="Parent portal navigation">
      {SECTIONS.map((section) => {
        const sectionLinks = section.hrefs
          .map((href) => LINKS.find((link) => link.href === href))
          .filter((link): link is ParentNavLink => Boolean(link));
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
