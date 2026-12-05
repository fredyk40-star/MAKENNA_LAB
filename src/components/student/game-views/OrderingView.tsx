"use client";

import type { GameViewProps } from "./types";

function chosenValues(value: string | string[] | undefined): string[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Removes the already-placed values from the token bank. Counting occurrences
 * (rather than filtering by value) keeps rounds with repeated words correct.
 */
function remainingChoices(choices: string[], chosen: string[]): string[] {
  const remaining = [...choices];
  for (const value of chosen) {
    const index = remaining.indexOf(value);
    if (index >= 0) remaining.splice(index, 1);
  }
  return remaining;
}

/** Ordering games: tap tokens to build a sequence, tap a placed token to remove it. */
export function OrderingView({ items, answers, onChange, disabled }: GameViewProps) {
  return (
    <div className="space-y-5">
      {items.map((item, position) => {
        const chosen = chosenValues(answers[item.itemId]);
        const remaining = remainingChoices(item.choices ?? [], chosen);
        return (
          <div key={item.itemId} className="rounded-2xl border border-foreground/10 bg-black/20 p-4">
            {item.passage && (
              <p className="mb-3 border-l-2 border-emerald-400/30 pl-3 text-sm leading-relaxed text-foreground/70">
                {item.passage}
              </p>
            )}
            <p className="text-sm font-semibold text-foreground">
              {position + 1}. {item.prompt}
            </p>

            <ol className="mt-3 space-y-2">
              {chosen.map((value, index) => (
                <li
                  key={`${item.itemId}-chosen-${index}`}
                  className="flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2"
                >
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-[11px] font-bold text-emerald-100">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-foreground">{value}</span>
                  <button
                    type="button"
                    onClick={() => onChange(item.itemId, chosen.filter((_, chosenIndex) => chosenIndex !== index))}
                    disabled={disabled}
                    aria-label={`Remove ${value}`}
                    className="rounded-full px-2 text-sm text-foreground/50 transition hover:text-rose-300"
                  >
                    ×
                  </button>
                </li>
              ))}
              {chosen.length === 0 && (
                <li className="text-xs text-foreground/45">Tap the pieces below in the right order.</li>
              )}
            </ol>

            <div className="mt-3 flex flex-wrap gap-2">
              {remaining.map((choice, index) => (
                <button
                  key={`${item.itemId}-choice-${index}`}
                  type="button"
                  onClick={() => onChange(item.itemId, [...chosen, choice])}
                  disabled={disabled}
                  className="rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs font-semibold text-foreground/75 transition hover:border-emerald-400/40 hover:bg-emerald-400/10 disabled:opacity-40"
                >
                  {choice}
                </button>
              ))}
              {remaining.length === 0 && chosen.length > 0 && (
                <span className="text-xs font-semibold text-emerald-200">All pieces placed.</span>
              )}
            </div>

            {chosen.length > 0 && (
              <button
                type="button"
                onClick={() => onChange(item.itemId, [])}
                disabled={disabled}
                className="mt-3 text-xs font-semibold text-foreground/45 transition hover:text-foreground/70"
              >
                Clear
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
