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

export function ParentNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Parent portal navigation" className="-mx-2 flex gap-2 overflow-x-auto px-2 pb-1">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/parent/children" && pathname.startsWith(`${href}/`)) || (href === "/parent/children" && pathname.startsWith("/parent/children"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
              active
                ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                : "border-white/10 bg-white/5 text-white/65 hover:border-white/25 hover:text-white"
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
