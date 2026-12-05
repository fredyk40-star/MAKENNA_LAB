/** Shared randomness helpers with an injectable source for deterministic tests. */

export type RandomFn = () => number;

export function shuffled<T>(items: readonly T[], random: RandomFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Inclusive random integer. */
export function randomInt(min: number, max: number, random: RandomFn = Math.random): number {
  if (max <= min) return min;
  return min + Math.floor(random() * (max - min + 1));
}
