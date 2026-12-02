import Image from "next/image";
import { ImageIcon, Sparkles } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import type { KgLevel } from "@/lib/kg/curriculum";

const REFERENCE_SHEETS = [
  {
    src: "/images/kg-learning/kg-learning-asset-sheet.png",
    alt: "KG learning illustration reference sheet with alphabet, number, shape and animal artwork.",
    label: "Reference sheet 01",
    width: 1536,
    height: 1024,
  },
  {
    src: "/images/kg-learning/kg-learning-asset-sheet-02.png",
    alt: "Second KG learning illustration reference sheet with additional alphabet, number and scene artwork.",
    label: "Reference sheet 02",
    width: 1536,
    height: 1024,
  },
] as const;

export function KgLevelHero({ level }: { level: KgLevel }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-emerald-400/25 bg-linear-to-br from-emerald-400/15 via-sky-400/10 to-emerald-400/10 p-6 sm:p-8">
      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-200">
        <Sparkles className="size-3.5" aria-hidden /> {level.ages}
      </span>
      <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{level.name}</h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-foreground/65">{level.tagline}</p>
    </section>
  );
}

export function KgReferenceGallery() {
  return (
    <StudentCard
      title="KG pictures"
      description="Two supplied illustration sheets, kept here as a visual reference."
      icon={ImageIcon}
      tone="sky"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {REFERENCE_SHEETS.map((sheet) => (
          <figure key={sheet.src} className="min-w-0 rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
            <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-foreground/5">
              <Image
                src={sheet.src}
                alt={sheet.alt}
                width={sheet.width}
                height={sheet.height}
                sizes="(max-width: 640px) 100vw, 50vw"
                className="h-full w-full object-contain"
              />
            </div>
            <figcaption className="mt-2 text-xs text-foreground/55">{sheet.label}</figcaption>
          </figure>
        ))}
      </div>
    </StudentCard>
  );
}
