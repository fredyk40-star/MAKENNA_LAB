"use client";

import type { GameSessionItem } from "@/lib/student/dto";

/** Memory cards: turn over two cards and match equal images. */
export function MemoryView({
  items,
  flipped,
  matched,
  onFlip,
  disabled,
}: {
  items: GameSessionItem[];
  flipped: string[];
  matched: string[];
  onFlip: (itemId: string) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <p className="mb-4 text-xs text-foreground/50">Turn over two cards and find each matching pair.</p>
      <div className="grid max-w-md grid-cols-3 gap-3">
        {items.map((item) => {
          const shown = flipped.includes(item.itemId) || matched.includes(item.itemId);
          return (
            <button
              key={item.itemId}
              type="button"
              onClick={() => onFlip(item.itemId)}
              disabled={shown || disabled}
              aria-label={shown ? `Card: ${item.image}` : "Hidden card"}
              className={`flex aspect-square items-center justify-center rounded-2xl border text-3xl transition ${
                matched.includes(item.itemId)
                  ? "border-emerald-400/40 bg-emerald-400/15"
                  : shown
                    ? "border-sky-400/40 bg-sky-400/15"
                    : "border-foreground/15 bg-foreground/5 hover:border-foreground/35"
              }`}
            >
              {shown ? item.image : "?"}
            </button>
          );
        })}
      </div>
    </>
  );
}
