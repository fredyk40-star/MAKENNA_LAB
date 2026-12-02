/**
 * Answer normalization shared by server-side grading.
 *
 * Case, surrounding whitespace, repeated spaces and common punctuation are
 * ignored so a child is not marked wrong for "Accra." instead of "accra".
 * Nothing else is changed: spelling still has to be correct.
 */
export function normaliseAnswer(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:'"]/g, "");
}
