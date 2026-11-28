import Link from "next/link";

export function Footer() {
  return (
    <footer
      id="contact"
      className="border-t border-white/10 bg-[#04060f] text-white"
    >
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 to-cyan-400 shadow-lg shadow-emerald-500/30">
                <span className="text-xl" aria-hidden>
                  ✦
                </span>
              </span>
              <span className="text-lg font-bold tracking-tight">
                MAKENNA<span className="text-emerald-300">LAB</span>
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/60">
              Discover. Learn. Experiment. Create. The AI-powered educational
              playground for children aged 5–15.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white/80">
              Explore
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <a href="#learning" className="text-sm text-white/60 transition-colors hover:text-white">
                  Learning
                </a>
              </li>
              <li>
                <a href="#labs" className="text-sm text-white/60 transition-colors hover:text-white">
                  Learning Labs
                </a>
              </li>
              <li>
                <a href="#how" className="text-sm text-white/60 transition-colors hover:text-white">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#faq" className="text-sm text-white/60 transition-colors hover:text-white">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white/80">
              Legal
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <Link href="/privacy" className="text-sm text-white/60 transition-colors hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-sm text-white/60 transition-colors hover:text-white">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white/80">
              Contact
            </h3>
            <ul className="mt-5 flex flex-col gap-3">
              <li>
                <a href="mailto:hello@makenna.lab" className="text-sm text-white/60 transition-colors hover:text-white">
                  hello@makenna.lab
                </a>
              </li>
              <li>
                <a href="#contact" className="text-sm text-white/60 transition-colors hover:text-white">
                  Ghana · Accra
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row">
          <p className="text-sm text-white/60">
            © 2026 MAKENNA LAB. All rights reserved.
          </p>
          <p className="text-sm text-white/50">
            Discover. Learn. Experiment. Create.
          </p>
        </div>
      </div>
    </footer>
  );
}
