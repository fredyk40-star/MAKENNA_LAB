import { calculateAgeYears } from "@/lib/parent/age";

/**
 * Pure helpers for the `mm/dd/yyyy` date-of-birth field used by student
 * self-signup. Safe to import from client components.
 */

const SLASH_FORMAT = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const ISO_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Returns an ISO `yyyy-mm-dd` date, or null when the input is not a real date. */
export function normalizeDateOfBirth(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const slash = SLASH_FORMAT.exec(trimmed);
  if (slash) {
    month = Number(slash[1]);
    day = Number(slash[2]);
    year = Number(slash[3]);
  } else {
    const iso = ISO_FORMAT.exec(trimmed);
    if (!iso) return null;
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  }

  if (year < 1900 || year > new Date().getUTCFullYear()) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  if (date.getTime() > Date.now()) return null;

  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Live age for the signup form. Returns null until a full valid date is typed. */
export function ageFromDateOfBirthInput(value: string): number | null {
  const iso = normalizeDateOfBirth(value);
  if (!iso) return null;
  try {
    return calculateAgeYears(iso);
  } catch {
    return null;
  }
}

export function toDisplayDateOfBirth(iso: string): string {
  const match = ISO_FORMAT.exec(iso.trim());
  if (!match) return iso;
  return `${match[2]}/${match[3]}/${match[1]}`;
}
