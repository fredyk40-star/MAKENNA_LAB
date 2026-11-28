/**
 * Pure PIN safety rules. Shared by Zod validation and the parent service so a
 * child's date of birth can never become their login PIN.
 */

const OBVIOUS_PINS = new Set([
  "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
  "1234", "4321", "123456", "654321", "112233", "121212", "101010",
]);

/** PIN-shaped strings that can be assembled from the date of birth. */
export function dobDerivedPins(dateOfBirth: string): Set<string> {
  const [year = "", month = "", day = ""] = dateOfBirth.split("-");
  const yy = year.slice(-2);
  const mm = month;
  const dd = day;
  const m = String(Number(month));
  const d = String(Number(day));

  return new Set(
    [
      yy + mm, yy + m, mm + yy, m + yy,
      dd + mm, d + mm, mm + dd, m + d,
      dd + yy, d + yy, yy + dd, yy + d,
      year + mm + dd, yy + mm + dd, dd + mm + yy,
    ].filter((value) => /^\d{4,6}$/.test(value)),
  );
}

export function isPinDerivedFromDob(pin: string, dateOfBirth: string): boolean {
  return dobDerivedPins(dateOfBirth).has(pin);
}

export function isObviousPin(pin: string): boolean {
  return OBVIOUS_PINS.has(pin);
}

export function pinSafetyError(pin: string, dateOfBirth: string): string | null {
  if (isObviousPin(pin)) {
    return "Choose a PIN that is not an obvious sequence or repeated digit.";
  }
  if (isPinDerivedFromDob(pin, dateOfBirth)) {
    return "Do not use the child's birth date as their PIN.";
  }
  return null;
}
