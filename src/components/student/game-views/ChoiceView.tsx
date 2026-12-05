"use client";

import type { GameViewProps } from "./types";

const inputClass =
  "mt-3 w-full rounded-xl border border-foreground/15 bg-black/25 px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50";

/** Single-answer games: a dropdown when choices exist, otherwise typed input. */
export function ChoiceView({ items, answers, onChange, disabled }: GameViewProps) {
  return (
    <div className="space-y-4">
      {items.map((item, position) => {
        const value = answers[item.itemId];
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
            {item.choices?.length ? (
              <select
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(item.itemId, event.target.value)}
                disabled={disabled}
                className={inputClass}
              >
                <option value="">Choose an answer…</option>
                {item.choices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(item.itemId, event.target.value)}
                placeholder="Type your answer"
                maxLength={1000}
                disabled={disabled}
                className={inputClass}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
