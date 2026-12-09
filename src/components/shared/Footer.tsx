import Link from "next/link";

import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export function Footer() {
  return (
    <footer
      id="contact"
      className="border-t border-ember-indigo/10 bg-ember-indigo/5 text-foreground"
    >
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandLogo size={44} />
            <p className="mt-4 text-sm leading-6 text-foreground/60">
              Discover. Learn. Experiment. Create. The AI-powered educational
              playground for children aged 5–15.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-foreground/80">
              Explore
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <a href="#how" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#explore" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  What Kids Explore
                </a>
              </li>
              <li>
                <a href="#parents" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  For Parents
                </a>
              </li>
              <li>
                <a href="#faq" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-foreground/80">
              Legal
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <Link href="/privacy" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-foreground/80">
              Contact
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <Link href="/contact" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  Contact the team
                </Link>
              </li>
              <li>
                <Link href="/contact#office" className="text-sm text-foreground/60 transition-colors hover:text-foreground">
                  Ghana · Accra
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-foreground/10 pt-8 sm:flex-row">
          <p className="text-sm text-foreground/60">
            © 2026 MAKENNA LAB. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <p className="text-sm text-foreground/50">
              Discover. Learn. Experiment. Create.
            </p>
            <Link
              href="/developer/login"
              className="text-sm text-foreground/50 hover:text-foreground mr-1"
              aria-label="Developer login"
            >
              -
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
