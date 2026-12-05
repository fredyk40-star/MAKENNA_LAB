"use client";

import type { GameViewProps } from "./types";

/** Sorting games: choose the bucket each item belongs to. */
export function SortingView({ items, answers, onChange, disabled }: GameViewProps) {
  return (
    <div className="space-y-4">
      {items.map((item, position) => {
        const value = answers[item.itemId];
        return (
          <div key={item.itemId} className="rounded-2xl border border-foreground/10 bg-black/20 p-4">
            <p className="text-sm font-semibold text-foreground">
              {position + 1}. {item.prompt}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(item.buckets ?? []).map((bucket) => {
                const selected = value === bucket;
                return (
                  <button
                    key={bucket}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange(item.itemId, bucket)}
                    disabled={disabled}
                    className={`rounded-full border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
                      selected
                        ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-100"
                        : "border-foreground/15 bg-foreground/5 text-foreground/70 hover:border-foreground/30"
                    }`}
                  >
                    {bucket}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
