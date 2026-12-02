"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

import { BrandLogo } from "@/components/shared/BrandLogo";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "#about" },
  { label: "Learning", href: "#learning" },
  { label: "Curriculum", href: "#curriculum" },
  { label: "Contact", href: "/contact" },
];

type AuthState = {
  authenticated: boolean;
  role: "parent" | "developer" | "student" | null;
};

type HeaderAction = { href: string; label: string; primary?: boolean };

export function Navbar({ mode = "default" }: { mode?: "default" | "portal" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [auth, setAuth] = useState<AuthState | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session-state", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { authenticated?: boolean; role?: AuthState["role"] } | null) => {
        if (!active || !data) return;
        setAuth({
          authenticated: data.authenticated === true,
          role: data.role ?? null,
        });
      })
      .catch(() => {
        // A failed check is treated as anonymous; the page remains usable.
      });
    return () => {
      active = false;
    };
  }, []);

  const close = useCallback(() => setOpen(false), []);

  // While the session check is in flight, only Contact is shown. This avoids
  // briefly exposing marketing links to a signed-in user.
  const showMarketingLinks =
    auth !== null && (!auth.authenticated || pathname === "/contact");

  const visibleLinks = showMarketingLinks
    ? NAV_LINKS
    : NAV_LINKS.filter((link) => link.label === "Contact");

  const actions: HeaderAction[] = (() => {
    if (auth?.authenticated) {
      if (auth.role === "student") {
        const isChildPortal = pathname.startsWith("/child/");
        return [
          {
            href: isChildPortal ? "/child/abc-learning" : "/student/dashboard",
            label: isChildPortal ? "ABC Learning" : "Learning",
            primary: true,
          },
        ];
      }
      if (auth.role === "developer") {
        // Deliberately no Developer entry point in the public header; the
        // developer portal must not be advertised to signed-in users.
        return [{ href: "/parent/dashboard", label: "Parent Portal", primary: true }];
      }
      return [
        { href: "/child/login", label: "Child Portal" },
        { href: "/parent/dashboard", label: "Parent Portal", primary: true },
      ];
    }
    if (mode === "portal") {
      return [
        { href: "/child/login", label: "Child Portal" },
        { href: "/parent/dashboard", label: "Parent Portal", primary: true },
      ];
    }
    return [
      { href: "/login", label: "Parent Login" },
      { href: "/student/login", label: "Student Login", primary: true },
    ];
  })();

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-foreground/10 bg-background/70 pt-[var(--makenna-safe-top)] backdrop-blur-xl">
      <nav
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-6"
        aria-label="Main navigation"
      >
        <Link href="/" className="flex min-w-0 shrink-0" onClick={close}>
          <BrandLogo size={44} priority />
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {visibleLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-foreground/70 transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={
                action.primary
                  ? "ripple-button inline-flex h-10 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/30 transition-colors hover:from-emerald-600 hover:to-indigo-700"
                  : "inline-flex h-10 items-center justify-center rounded-full border border-foreground/20 bg-foreground/5 px-5 text-sm font-semibold text-foreground transition-colors hover:bg-foreground/10"
              }
            >
              {action.label}
            </Link>
          ))}
        </div>

        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground md:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation-menu"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? (
            <X className="size-5" aria-hidden />
          ) : (
            <Menu className="size-5" aria-hidden />
          )}
        </button>
      </nav>

      {open ? (
        <motion.div
          id="mobile-navigation-menu"
          className="border-t border-foreground/10 bg-background/95 px-5 pb-[var(--makenna-safe-bottom)] pt-4 backdrop-blur-xl md:hidden"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <div className="flex flex-col gap-1">
            {visibleLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={close}
                className="rounded-xl px-4 py-3 text-base font-medium text-foreground/80 transition-colors hover:bg-foreground/5 hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={close}
                className={
                  action.primary
                    ? "ripple-button inline-flex h-12 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 text-base font-semibold text-foreground shadow-lg shadow-emerald-500/30"
                    : "inline-flex h-12 items-center justify-center rounded-full border border-foreground/20 bg-foreground/5 px-5 text-base font-semibold text-foreground"
                }
              >
                {action.label}
              </Link>
            ))}
          </div>
        </motion.div>
      ) : null}
    </header>
  );
}
