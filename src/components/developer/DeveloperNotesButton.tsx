"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, X } from "lucide-react";

import { Modal } from "@/components/shared/Modal";
import { developerNotes, developerWorkflow, type DeveloperNote } from "@/lib/developer/notes";

export function DeveloperNotesButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<{ pathname: string; id: string } | null>(null);

  const current: DeveloperNote | undefined = developerNotes
    .filter((note) => Boolean(note.href) && (pathname === note.href || pathname.startsWith(`${note.href}/`)))
    .sort((left, right) => (right.href?.length ?? 0) - (left.href?.length ?? 0))[0];
  const active: DeveloperNote | undefined =
    (selection?.pathname === pathname
      ? developerNotes.find((note) => note.id === selection.id)
      : undefined) ??
    current ??
    developerNotes[0];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open developer portal notes"
        className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:border-sky-400/50 hover:text-sky-100"
      >
        <BookOpen className="size-3.5" aria-hidden />
        Notes
      </button>

      {open && active && (
        <Modal onClose={() => setOpen(false)} labelledBy="developer-notes-title">
          <div className="flex max-h-[calc(100dvh-4rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-foreground/15 bg-card shadow-2xl shadow-black/50">
            <div className="flex items-start justify-between gap-4 border-b border-foreground/10 p-5 sm:p-6">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-200">
                  <BookOpen className="size-3" aria-hidden /> Developer notes
                </span>
                <h2 id="developer-notes-title" className="mt-3 text-xl font-semibold text-foreground sm:text-2xl">
                  How to use the developer portal
                </h2>
                <p className="mt-1 text-sm text-foreground/55">
                  Pick a page on the left for its purpose, workflow and guardrails. On a developer page, its own notes open first.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notes"
                className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="mb-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
                <h3 className="text-sm font-semibold text-foreground/85">Recommended build order</h3>
                <ol className="mt-2 flex flex-wrap gap-2 text-xs text-foreground/60">
                  {developerWorkflow.map((step, index) => (
                    <li key={step} className="rounded-full border border-foreground/12 bg-foreground/5 px-2.5 py-1">
                      {index + 1}. {step}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
                <nav aria-label="Developer note pages" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                  {developerNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelection({ pathname, id: note.id })}
                      aria-current={active.id === note.id ? "page" : undefined}
                      className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition lg:w-full ${
                        active.id === note.id
                          ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-200"
                          : "border-foreground/10 bg-foreground/[0.03] text-foreground/60 hover:text-foreground"
                      }`}
                    >
                      {note.label}
                    </button>
                  ))}
                </nav>

                <article className="min-w-0 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-foreground">{active.label}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-foreground/65">{active.summary}</p>
                    </div>
                    {active.href && (
                      <Link
                        href={active.href}
                        onClick={() => setOpen(false)}
                        className="shrink-0 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/50"
                      >
                        Open page
                      </Link>
                    )}
                  </div>

                  <section className="mt-5">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">How to use it</h4>
                    <ol className="mt-2 space-y-2">
                      {active.steps.map((step, index) => (
                        <li key={step} className="flex gap-3 text-sm leading-relaxed text-foreground/70">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground/15 text-[10px] text-foreground/50">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </section>

                  <section className="mt-5">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">Good to know</h4>
                    <ul className="mt-2 space-y-1.5">
                      {active.notes.map((note) => (
                        <li key={note} className="flex gap-2 text-sm leading-relaxed text-foreground/60">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-400/70" aria-hidden />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {active.examples && active.examples.length > 0 && (
                    <section className="mt-5">
                      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">Examples</h4>
                      <div className="mt-2 space-y-3">
                        {active.examples.map((example) => (
                          <div key={example.title}>
                            <p className="text-xs font-medium text-foreground/70">{example.title}</p>
                            <pre className="mt-1.5 overflow-x-auto rounded-xl border border-foreground/10 bg-black/30 p-3 text-[11px] leading-relaxed text-foreground/70">
                              <code>{example.body}</code>
                            </pre>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
