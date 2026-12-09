"use client";

import { useState } from "react";
import { ExternalLink, Film, Image as ImageIcon, Link2, X } from "lucide-react";

import { Modal } from "@/components/shared/Modal";
import {
  embeddableVideoUrl,
  type CertificateMedia,
  type CertificateMediaKind,
} from "@/lib/certificates/design";

export const mediaIcon: Record<CertificateMediaKind, typeof Film> = {
  image: ImageIcon,
  video: Film,
  link: Link2,
};

/** Uploaded assets point at the developer route; previews must not leak scopes. */
function previewUrl(item: CertificateMedia): string {
  return item.url;
}

export function CertificateMediaPreview({ item, onClose }: { item: CertificateMedia; onClose: () => void }) {
  const embed = item.kind === "video" ? embeddableVideoUrl(item.url) : null;

  return (
    <Modal onClose={onClose}>
      <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-surface-border bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-surface-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-foreground/45">{item.kind}</p>
            <h2 className="mt-0.5 truncate text-base font-semibold text-foreground">{item.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg border border-surface-border p-2 text-foreground/60 transition hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="max-h-[70dvh] overflow-y-auto px-5 py-4">
          {item.kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary uploaded or remote attachment
            <img src={previewUrl(item)} alt={item.title} className="mx-auto max-h-[64dvh] w-auto rounded-xl object-contain" />
          ) : item.kind === "video" && embed ? (
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={embed}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                allowFullScreen
                className="size-full"
              />
            </div>
          ) : item.kind === "video" ? (
            <video src={item.url} controls playsInline className="mx-auto max-h-[64dvh] w-full rounded-xl bg-black" />
          ) : (
            <div className="rounded-xl border border-surface-border bg-input p-4">
              <p className="text-sm text-foreground/70">
                This attachment opens on another site. Review the address before continuing.
              </p>
              <p className="mt-3 break-all rounded-lg bg-foreground/5 px-3 py-2 text-xs text-foreground/60">{item.url}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-surface-border px-5 py-4">
          <span className="truncate text-xs text-foreground/40">{item.url}</span>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-surface-border px-3.5 py-2 text-sm text-foreground/80 transition hover:text-foreground"
          >
            <ExternalLink className="size-3.5" aria-hidden /> Open original
          </a>
        </div>
      </div>
    </Modal>
  );
}

/** Attachment chips shown under a certificate; each opens an in-app modal. */
export function CertificateMediaChips({ items }: { items: CertificateMedia[] }) {
  const [active, setActive] = useState<CertificateMedia | null>(null);
  if (items.length === 0) return null;

  return (
    <div className="no-print flex flex-wrap gap-2">
      {items.map((item) => {
        const Icon = mediaIcon[item.kind];
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActive(item)}
            className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/75 transition hover:border-emerald-400/40 hover:text-foreground"
          >
            <Icon className="size-3.5" aria-hidden />
            <span className="max-w-[16rem] truncate">{item.title}</span>
          </button>
        );
      })}
      {active && <CertificateMediaPreview item={active} onClose={() => setActive(null)} />}
    </div>
  );
}
