"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  PenLine,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { RailSection, useRailCollapsed } from "@/components/layout/PortalSidebar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { PublicUser } from "@/lib/auth/dto";

type TeacherNavLink = { href: string; label: string; icon: LucideIcon };

const SECTIONS: { label: string; links: TeacherNavLink[] }[] = [
  {
    label: "Classroom",
    links: [
      { href: "/teacher/dashboard", label: "My classes", icon: LayoutDashboard },
      { href: "/teacher/lessons", label: "Lessons", icon: BookOpen },
      { href: "/teacher/games", label: "Games", icon: Gamepad2 },
    ],
  },
  {
    label: "Practice & insight",
    links: [
      { href: "/teacher/quizzes", label: "Quizzes", icon: HelpCircle },
      { href: "/teacher/quizzes/builder", label: "Quiz builder", icon: PenLine },
      { href: "/teacher/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Teacher rail: sectioned links plus the account and sign-out block. */
export function TeacherNav({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useRailCollapsed();
  const { post, ready } = useAuthFetch();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await post("/api/teacher/logout", {});
      router.push("/teacher/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function renderLink({ href, label, icon: Icon }: TeacherNavLink) {
    const active = isActive(pathname, href);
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
        <Icon className="size-4 shrink-0" aria-hidden />
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      </Link>
    );
  }

  return (
    <nav aria-label="Teacher navigation">
      {SECTIONS.map((section) => (
        <RailSection key={section.label} label={section.label}>
          {section.links.map(renderLink)}
        </RailSection>
      ))}

      <div className="mt-4 border-t border-foreground/10 pt-3">
        <div className={`flex items-center gap-2.5 px-1 py-1.5 ${collapsed ? "justify-center px-0" : ""}`}>
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-foreground ring-2 ring-primary/25"
          >
            <GraduationCap className="size-4" />
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {user.fullName ?? user.email}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-foreground/50">
                <ShieldCheck className="size-3" aria-hidden /> Teacher account
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={busy || !ready}
          aria-label="Sign out of teacher portal"
          title={collapsed ? "Sign out" : undefined}
          className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-foreground/15 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 ${
            collapsed ? "px-0 py-2" : "px-3 py-2"
          }`}
        >
          <LogOut className="size-3.5" aria-hidden /> {!collapsed && (busy ? "Signing out…" : "Sign out")}
        </button>
      </div>
    </nav>
  );
}
