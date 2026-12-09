"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  Bot,
  BookOpen,
  BookA,
  ClipboardCheck,
  FileBadge,
  Gamepad2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

import type { StudentPermissions } from "@/lib/student/dto";
import { CountBadge } from "@/components/shared/CountBadge";
import { RailSection, useRailCollapsed } from "@/components/layout/PortalSidebar";

type NavLink = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: keyof StudentPermissions;
};

const LINKS: NavLink[] = [
  { href: "/student/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/student/subjects", label: "Subjects", icon: BookOpen },
  { href: "/student/vocabulary", label: "Vocabulary", icon: BookA },
  { href: "/student/quizzes", label: "Quizzes", icon: ClipboardCheck, permission: "quizzesEnabled" },
  { href: "/student/games", label: "Games", icon: Gamepad2, permission: "gamesEnabled" },
  { href: "/student/ai-tutor", label: "AI Tutor", icon: Bot, permission: "aiTutorEnabled" },
  { href: "/student/achievements", label: "Badges", icon: Award },
  { href: "/student/certificates", label: "Certificates", icon: FileBadge },
  { href: "/student/rewards", label: "Rewards", icon: Sparkles },
  { href: "/student/notifications", label: "Notifications", icon: Bell },
  { href: "/student/profile", label: "Profile", icon: UserRound },
];

const SECTIONS = [
  {
    label: "Learning",
    hrefs: [
      "/student/dashboard",
      "/student/kg",
      "/student/subjects",
      "/student/vocabulary",
      "/student/quizzes",
      "/student/games",
      "/student/ai-tutor",
    ],
  },
  { label: "Achievements", hrefs: ["/student/achievements", "/student/certificates", "/student/rewards"] },
  { label: "Account", hrefs: ["/student/notifications", "/student/profile"] },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Student navigation. `sidebar` is the persistent rail used from tablet width
 * up and `bottom` is the phone tab bar; both share the same link set.
 *
 * Active states use the theme's `--primary` so the rail follows the visitor's
 * selected theme instead of a fixed accent.
 */
export function StudentNav({
  permissions,
  showKg = false,
  variant = "sidebar",
}: {
  permissions: StudentPermissions;
  showKg?: boolean;
  variant?: "sidebar" | "bottom";
}) {
  const pathname = usePathname();
  const collapsed = useRailCollapsed();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const refreshUnread = () => fetch("/api/student/notifications/count", { credentials: "include", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { count?: number } | null) => {
        if (active && data) setUnread(data.count ?? 0);
      })
      .catch(() => {
        // Badges are supplementary; navigation still works without counts.
      });
    void refreshUnread();
    window.addEventListener("makenna:notifications-read", refreshUnread);
    return () => {
      active = false;
      window.removeEventListener("makenna:notifications-read", refreshUnread);
    };
  }, [pathname]);

  // The phone "More" sheet closes on Escape and on an outside press, locks the
  // page behind it, keeps Tab inside the sheet and returns focus to its trigger.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    morePanelRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        moreButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !morePanelRef.current) return;
      const focusable = Array.from(
        morePanelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (morePanelRef.current?.contains(target) || moreButtonRef.current?.contains(target)) return;
      setOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  const kgLink: NavLink = { href: "/student/kg", label: "KG Lab", icon: GraduationCap };
  const links = [...LINKS.slice(0, 1), ...(showKg ? [kgLink] : []), ...LINKS.slice(1)].filter(
    (link) => !link.permission || permissions[link.permission],
  );

  if (variant === "bottom") {
    const primaryHrefs = new Set([
      "/student/dashboard",
      "/student/subjects",
      showKg ? "/student/kg" : "/student/games",
      "/student/profile",
    ]);
    const primaryLinks = links.filter(({ href }) => primaryHrefs.has(href));
    const moreLinks = links.filter(({ href }) => !primaryHrefs.has(href));
    const moreActive = moreLinks.some(({ href }) => isActive(pathname, href));

    return (
      <nav
        aria-label="Student quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around gap-1 border-t border-foreground/10 bg-card/95 px-2 pb-[var(--makenna-safe-bottom)] pt-1 backdrop-blur-xl md:hidden"
      >
        {open && (
          <div
            ref={morePanelRef}
            id="student-mobile-more"
            role="dialog"
            aria-modal="true"
            aria-label="More student sections"
            className="absolute inset-x-2 bottom-full mb-2 grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-card-border bg-surface p-3 shadow-2xl backdrop-blur-xl"
          >
            {moreLinks.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium ${
                    active
                      ? "border-primary/40 bg-primary/15 text-foreground"
                      : "border-card-border bg-card text-foreground hover:bg-surface"
                  }`}
                >
                  <Icon className="size-4" aria-hidden />
                  <span>{label}</span>
                  {href === "/student/notifications" && unread > 0 ? (
                    <CountBadge count={unread} label="unread notifications" tone="rose" />
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}
        {primaryLinks.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition sm:text-[11px] ${
                active ? "bg-primary/15 text-foreground" : "text-foreground/55 hover:text-foreground"
              }`}
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden />
                {href === "/student/notifications" && unread > 0 ? (
                  <span className="absolute -right-2 -top-1">
                    <CountBadge count={unread} label="unread notifications" tone="rose" />
                  </span>
                ) : null}
              </span>
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
        <button
          ref={moreButtonRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={open ? "student-mobile-more" : undefined}
          className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition sm:text-[11px] ${
            moreActive || open ? "bg-primary/15 text-foreground" : "text-foreground/55"
          }`}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          <span>More</span>
        </button>
      </nav>
    );
  }

  function renderLink({ href, label, icon: Icon }: NavLink) {
    const active = isActive(pathname, href);
    const badge = href === "/student/notifications" && unread > 0 ? unread : 0;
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
            ? "bg-linear-to-r from-primary/20 to-primary/5 text-foreground ring-1 ring-primary/30"
            : "text-foreground/60 hover:bg-foreground/5 hover:text-foreground"
        }`}
      >
        <span className="relative shrink-0">
          <Icon className="size-4" aria-hidden />
          {collapsed && badge > 0 ? (
            <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-rose-500" aria-hidden />
          ) : null}
        </span>
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {!collapsed && badge > 0 ? (
          <CountBadge count={badge} label="unread notifications" tone="rose" />
        ) : null}
        {!collapsed && active ? <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden /> : null}
      </Link>
    );
  }

  return (
    <nav aria-label="Student portal navigation">
      {SECTIONS.map((section) => {
        const sectionLinks = section.hrefs
          .map((href) => links.find((link) => link.href === href))
          .filter((link): link is NavLink => Boolean(link));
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
