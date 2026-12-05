import type { GameSessionItem } from "@/lib/student/dto";
import type { ResponseValue } from "./types";

/**
 * Whether one game item has enough input to submit. Ordering requires every
 * token to be placed; sorting requires a bucket; other engines need any answer.
 */
export function isAnswerComplete(
  item: GameSessionItem,
  engine: string,
  value: ResponseValue | undefined,
): boolean {
  if (engine === "ordering") {
    const total = item.choices?.length ?? 0;
    return total > 0 && Array.isArray(value) && value.length === total;
  }
  if (engine === "sorting") {
    return typeof value === "string" && value.length > 0;
  }
  if (Array.isArray(value)) return value.length > 0;
  return typeof value === "string" && value.trim().length > 0;
}
