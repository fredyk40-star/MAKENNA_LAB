"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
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

import { developerNav } from "@/lib/developer/ui-config";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Library,
  Sparkles,
  ClipboardCheck,
  Bot,
  HelpCircle,
  Gamepad2,
  Trophy,
  Award,
  BarChart3,
  Bell,
  ScrollText,
  Settings,
  Network,
  PenLine,
  Upload,
};

export function DeveloperNav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();

  if (variant === "mobile") {
    return (
      <nav
        aria-label="Developer navigation"
        className="flex gap-2 overflow-x-auto border-t border-white/10 bg-[#050816]/95 px-3 py-2 backdrop-blur-xl lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {developerNav.map((link) => {
          const Icon = icons[link.icon] ?? LayoutDashboard;
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition",
                active
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                  : "border-white/10 bg-white/5 text-white/60",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {link.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Developer navigation" className="space-y-1">
      {developerNav.map((link) => {
        const Icon = icons[link.icon] ?? LayoutDashboard;
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-linear-to-r from-emerald-500/20 to-indigo-500/10 text-white shadow-inner shadow-emerald-400/10"
                : "text-white/55 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
