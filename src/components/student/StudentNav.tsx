"use client";

import { useEffect, useState } from "react";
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

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Responsive navigation: desktop sidebar, tablet collapsible, mobile tab bar. */
export function StudentNav({
  permissions,
  showKg = false,
  variant = "sidebar",
  className,
}: {
  permissions: StudentPermissions;
  showKg?: boolean;
  variant?: "sidebar" | "collapsible" | "bottom" | "premium";
  className?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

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
            id="student-mobile-more"
            className="absolute inset-x-2 bottom-full mb-2 grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-white/15 bg-[#0f1f35]/98 p-3 shadow-2xl backdrop-blur-xl"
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
                      ? "border-emerald-400/30 bg-emerald-400/20 text-emerald-100"
                      : "border-white/10 bg-white/10 text-white/85 hover:bg-white/15"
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
                active ? "bg-emerald-400/15 text-emerald-200" : "text-foreground/55 hover:text-foreground"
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
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={open ? "student-mobile-more" : undefined}
          className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition sm:text-[11px] ${
            moreActive || open ? "bg-emerald-400/15 text-emerald-200" : "text-foreground/55"
          }`}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          <span>More</span>
        </button>
      </nav>
    );
  }

  if (variant === "collapsible") {
    return (
      <div className="hidden md:block lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="student-tablet-navigation"
          className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10"
        >
          {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          Learning menu
        </button>
        {open && (
          <nav
            id="student-tablet-navigation"
            aria-label="Student portal navigation"
            className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-foreground/10 bg-black/30 p-3"
          >
            {links.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200"
                      : "border-foreground/10 bg-foreground/5 text-foreground/65 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" aria-hidden /> {label}
                {href === "/student/notifications" && unread > 0 ? <CountBadge count={unread} label="unread notifications" tone="rose" /> : null}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    );
  }

  if (variant === "premium") {
    return (
      <div className={className ?? "hidden md:block"}>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="student-premium-navigation"
          className="inline-flex w-full items-center justify-between gap-2 rounded-2xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm font-semibold text-foreground/85 backdrop-blur-xl transition hover:bg-foreground/10"
        >
          <span className="inline-flex items-center gap-2">
            {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
            {open ? "Close menu" : "Learning menu"}
          </span>
          <span className="text-xs font-medium text-foreground/45">{open ? "Hide" : "Show"} learning links</span>
        </button>
        {open && (
          <nav
            id="student-premium-navigation"
            aria-label="Student portal navigation"
            className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-foreground/10 bg-foreground/5 p-3 backdrop-blur-xl"
          >
            {links.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200"
                      : "border-foreground/10 bg-foreground/5 text-foreground/65 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" aria-hidden /> <span className="truncate">{label}</span>
                  {href === "/student/notifications" && unread > 0 ? <CountBadge count={unread} label="unread notifications" tone="rose" /> : null}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    );
  }

  return (
    <nav aria-label="Student portal navigation" className="space-y-1.5">
      {links.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              active
                ? "bg-linear-to-r from-emerald-400/20 to-cyan-400/10 text-foreground ring-1 ring-emerald-300/25"
                : "text-foreground/55 hover:bg-foreground/5 hover:text-foreground"
            }`}
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className="truncate">{label}</span>
            {href === "/student/notifications" && unread > 0 ? <CountBadge count={unread} label="unread notifications" tone="rose" /> : null}
            {active && <span className="ml-auto size-1.5 rounded-full bg-emerald-300" aria-hidden />}
          </Link>
        );
      })}
      <p className="flex items-center gap-2 px-4 pt-5 text-[11px] uppercase tracking-widest text-foreground/25">
        <Sparkles className="size-3" aria-hidden /> Keep exploring
      </p>
    </nav>
  );
}
