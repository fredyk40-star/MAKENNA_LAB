"use client";

import { useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import Image from "next/image";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "#about" },
  { label: "Learning", href: "#learning" },
  { label: "Curriculum", href: "#curriculum" },
  { label: "Contact", href: "#contact" },
];

export function Navbar({ mode = "default" }: { mode?: "default" | "portal" }) {
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050816]/70 backdrop-blur-xl">
      <nav
        className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6"
        aria-label="Main navigation"
      >
        <Link
          href="/"
          className="flex items-center gap-3"
          onClick={close}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 to-cyan-400 shadow-lg shadow-emerald-500/30">
            <Image
              src="/logo/Makenna Lab Learning Emblem-1.png"
              alt="Makenna Lab Learning Emblem"
              width={20}
              height={20}
              priority
              className="h-5 w-5 object-contain"
            />
          </span>

          <span className="text-lg font-bold tracking-tight text-white">
            MAKENNA<span className="text-emerald-300">LAB</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-white/70 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {mode === "portal" ? (
            <>
              <Link
                href="/student/login"
                className="text-sm font-semibold text-white/70 transition-colors hover:text-white"
              >
                Student Portal
              </Link>
              <Link
                href="/parent/dashboard"
                className="inline-flex h-10 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 px-5 text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/20"
              >
                Parent Portal
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="inline-flex h-10 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30 transition-colors hover:from-emerald-600 hover:to-indigo-700"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white md:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation-menu"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? (
            <X className="h-6 w-6" aria-hidden />
          ) : (
            <Menu className="h-6 w-6" aria-hidden />
          )}
        </button>
      </nav>

      {open ? (
        <motion.div
          id="mobile-navigation-menu"
          className="border-t border-white/10 bg-[#050816]/95 px-6 pb-6 pt-4 backdrop-blur-xl md:hidden"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={close}
                className="rounded-xl px-4 py-3 text-base font-medium text-white/80 transition-colors hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {mode === "portal" ? (
              <>
                <Link
                  href="/student/login"
                  onClick={close}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/5 px-5 text-base font-semibold text-white"
                >
                  Student Portal
                </Link>
                <Link
                  href="/parent/dashboard"
                  onClick={close}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 px-5 text-base font-semibold text-emerald-200"
                >
                  Parent Portal
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={close}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/5 px-5 text-base font-semibold text-white"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={close}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 text-base font-semibold text-white shadow-lg shadow-emerald-500/30"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </motion.div>
      ) : null}
    </header>
  );
}
