/**
 * Runs an async worker over a list with bounded concurrency.
 *
 * Push delivery fans out to many devices; sending them all at once can exhaust
 * sockets, while sending one at a time is slow. This keeps at most `limit`
 * workers in flight and preserves no particular completion order.
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const workers = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function run(): Promise<void> {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index]!, index);
    }
  }

  await Promise.all(Array.from({ length: workers }, run));
  return results;
}
