import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle, ShieldCheck } from "lucide-react";

import { ContactForm } from "@/components/contact/ContactForm";
import { Footer } from "@/components/shared/Footer";
import { Navbar } from "@/components/shared/Navbar";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Reach the MAKENNA LAB office, support team or platform developers.",
};

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar />
      <main className="flex-1 px-5 pb-24 pt-28 sm:px-8 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              <MessageCircle className="size-3.5" aria-hidden /> Get in touch
            </span>
            <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-5xl">
              We&apos;re here to help.
            </h1>
            <p className="mt-4 text-base leading-7 text-foreground/65 sm:text-lg">
              Send a message to the Makenna office, ask about your child&apos;s account, or reach
              the platform developers. Every message is delivered to the team and stored securely.
            </p>
          </div>

          <div className="mt-10 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <section className="min-w-0 rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-8">
              <h2 className="text-xl font-semibold">Send us a message</h2>
              <p className="mt-2 text-sm text-foreground/55">
                Fill in the form and we&apos;ll reply to the email address you provide.
              </p>
              <div className="mt-7">
                <ContactForm />
              </div>
            </section>

            <aside className="min-w-0 space-y-6">
              <section
                id="office"
                className="rounded-3xl border border-foreground/15 bg-foreground/5 p-5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-7"
              >
                <h2 className="text-xl font-semibold">Makenna office</h2>
                <div className="mt-5 space-y-4 text-sm text-foreground/70">
                  <p className="flex items-start gap-3 break-words">
                    <Mail className="mt-0.5 size-4 shrink-0 text-emerald-300" aria-hidden />
                    <a href="mailto:hello@makenna.lab" className="hover:text-foreground hover:underline">
                      hello@makenna.lab
                    </a>
                  </p>
                  <p className="flex items-start gap-3 break-words">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-emerald-300" aria-hidden />
                    <span>Accra, Ghana</span>
                  </p>
                  <p className="flex items-start gap-3 break-words">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" aria-hidden />
                    <span>We usually respond within two working days.</span>
                  </p>
                </div>
              </section>

              <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/5 p-5 sm:p-7">
                <h2 className="text-lg font-semibold text-emerald-100">Developer support</h2>
                <p className="mt-3 text-sm leading-6 text-foreground/60">
                  Choose “Platform / developer support” in the form for technical issues, security
                  reports or curriculum tooling questions. Please never include passwords or PINs.
                </p>
              </section>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
