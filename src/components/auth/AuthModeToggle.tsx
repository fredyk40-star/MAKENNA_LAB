"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

const MODES = [
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create account" },
] as const;

/**
 * Switches between the sign-in and registration routes.
 *
 * It is deliberately real navigation rather than local state: the two routes
 * already own different forms, metadata and redirects, and links keep the back
 * button, deep links and crawlers working. Typed values are not carried across
 * the swap, which also avoids putting an email address into browser history.
 */
export function AuthModeToggle() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Account access"
      className="mx-auto mb-4 grid w-full max-w-sm grid-cols-2 gap-1 rounded-full border border-white/10 bg-white/[0.045] p-1 backdrop-blur-md sm:mb-6"
    >
      {MODES.map((mode) => {
        const active = pathname === mode.href;
        return (
          <Link
            key={mode.href}
            href={mode.href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#06271d] ${
              active ? "text-emerald-950" : "text-white/65 hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId="auth-mode-pill"
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="absolute inset-0 rounded-full bg-linear-to-r from-emerald-200 via-emerald-300 to-teal-300 shadow-[0_10px_30px_-12px_rgba(52,211,153,0.95)]"
              />
            )}
            <span className="relative z-10">{mode.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
