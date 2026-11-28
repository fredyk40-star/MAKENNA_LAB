"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  FileBarChart,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";

const LINKS = [
  { href: "/parent/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/parent/children", label: "Children", icon: Users },
  { href: "/parent/progress", label: "Progress", icon: BarChart3 },
  { href: "/parent/reports", label: "Reports", icon: FileBarChart },
  { href: "/parent/ai-settings", label: "AI Tutor", icon: Bot },
  { href: "/parent/settings", label: "Settings", icon: Settings },
];

export function ParentNav({ variant = "pills" }: { variant?: "pills" | "bottom" }) {
  const pathname = usePathname();

  if (variant === "bottom") {
    return (
      <nav
        aria-label="Parent portal navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-1 overflow-x-auto border-t border-foreground/10 bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/parent/children" && pathname.startsWith(`${href}/`)) || (href === "/parent/children" && pathname.startsWith("/parent/children"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 min-w-[64px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition sm:text-[11px] ${
                active ? "bg-emerald-400/15 text-emerald-200" : "text-foreground/55 hover:text-foreground"
              }`}
            >
              <Icon className="size-5" aria-hidden />
              <span className="truncate">{label}</span>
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
                ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                : "border-foreground/10 bg-foreground/5 text-foreground/65 hover:border-foreground/25 hover:text-foreground"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
