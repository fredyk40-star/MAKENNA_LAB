"use client";

import { useMemo, useState } from "react";

import { inputClass } from "@/components/auth/AuthFields";

/**
 * Date-of-birth picker for student signup.
 *
 * Three selects replace the old free-text field: learners choose from short
 * lists instead of typing a format, impossible dates such as 31 February can
 * never be built, and the emitted value stays the `mm/dd/yyyy` string the rest
 * of the signup pipeline already validates.
 *
 * The component owns its month/day/year parts because a partial choice has no
 * single canonical string. `value` is only read on mount; every later change
 * flows out through `onChange` in the format above, or as "" while incomplete.
 */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Mirrors the absolute age bounds enforced in src/lib/parent/policy.ts (3–18).
// The range also covers birthdays that have not happened yet this year, so a
// learner on either edge of the policy can still pick the correct year.
const EARLIEST_AGE = 3;
const LATEST_AGE = 18;

type Parts = {
  month: string;
  day: string;
  year: string;
};

const EMPTY: Parts = { month: "", day: "", year: "" };

function parseValue(value: string): Parts {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return EMPTY;
  return {
    month: String(Number(match[1])),
    day: String(Number(match[2])),
    year: match[3],
  };
}

/** Last day of a 1-based month. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function DateOfBirthPicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [parts, setParts] = useState<Parts>(() => parseValue(value));

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const options: number[] = [];
    for (let year = currentYear - EARLIEST_AGE; year >= currentYear - LATEST_AGE - 1; year -= 1) {
      options.push(year);
    }
    return options;
  }, []);

  // All 31 days stay listed so the selects never shift under a learner's finger.
  // Once month and year are known, an impossible day is clamped the way native
  // date pickers behave (31 January -> 28/29 February instead of vanishing).
  function commit(next: Parts) {
    let day = next.day;
    if (next.month && next.year && day) {
      const limit = daysInMonth(Number(next.year), Number(next.month));
      if (Number(day) > limit) day = String(limit);
    }

    setParts({ ...next, day });
    const month = next.month ? String(Number(next.month)).padStart(2, "0") : "";
    const paddedDay = day ? String(Number(day)).padStart(2, "0") : "";
    onChange(month && paddedDay && next.year ? `${month}/${paddedDay}/${next.year}` : "");
  }

  return (
    <div
      role="group"
      aria-label="Date of birth"
      className="grid grid-cols-[1.8fr_1fr_1.1fr] gap-2"
    >
      <select
        id={id}
        aria-label="Birth month"
        value={parts.month}
        onChange={(event) => commit({ ...parts, month: event.target.value })}
        className={`${inputClass} px-2.5 sm:px-3`}
        required
      >
        <option value="">Month</option>
        {MONTHS.map((name, index) => (
          <option key={name} value={String(index + 1)}>
            {name}
          </option>
        ))}
      </select>

      <select
        aria-label="Birth day"
        value={parts.day}
        onChange={(event) => commit({ ...parts, day: event.target.value })}
        className={`${inputClass} px-2.5 sm:px-3`}
        required
      >
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
          <option key={day} value={String(day)}>
            {day}
          </option>
        ))}
      </select>

      <select
        aria-label="Birth year"
        value={parts.year}
        onChange={(event) => commit({ ...parts, year: event.target.value })}
        className={`${inputClass} px-2.5 sm:px-3`}
        required
      >
        <option value="">Year</option>
        {years.map((year) => (
          <option key={year} value={String(year)}>
            {year}
          </option>
        ))}
      </select>
    </div>
  );
}
