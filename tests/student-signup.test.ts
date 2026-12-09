import { describe, expect, it } from "vitest";

import {
  ageFromDateOfBirthInput,
  normalizeDateOfBirth,
  toDisplayDateOfBirth,
} from "@/lib/student-signup/date";
import { studentSignupSchema } from "@/lib/validation/student-signup";

const validSignup = {
  firstName: "Ama",
  lastName: "Mensah",
  email: "AMA@example.com",
  dateOfBirth: "05/10/2016",
  schoolClass: "Basic 4",
  schoolClassId: null,
  teacherClassId: null,
  teacherClassName: null,
  learningLanguage: "en",
  learningInterests: ["science", "art"],
  avatarId: "emerald",
  pin: "2580",
  confirmPin: "2580",
  consent: true,
};

describe("normalizeDateOfBirth", () => {
  it("converts mm/dd/yyyy into an ISO date", () => {
    expect(normalizeDateOfBirth("05/10/2016")).toBe("2016-05-10");
    expect(normalizeDateOfBirth("5/1/2016")).toBe("2016-05-01");
  });

  it("accepts an already-ISO date", () => {
    expect(normalizeDateOfBirth("2016-05-10")).toBe("2016-05-10");
  });

  it("rejects impossible, future and empty dates", () => {
    expect(normalizeDateOfBirth("31/02/2010")).toBeNull();
    expect(normalizeDateOfBirth("02/30/2010")).toBeNull();
    expect(normalizeDateOfBirth("01/01/2999")).toBeNull();
    expect(normalizeDateOfBirth("not a date")).toBeNull();
    expect(normalizeDateOfBirth("")).toBeNull();
  });

  it("round-trips the display format", () => {
    expect(toDisplayDateOfBirth("2016-05-10")).toBe("05/10/2016");
  });
});

describe("ageFromDateOfBirthInput", () => {
  it("returns an age for a valid date and null while typing", () => {
    const age = ageFromDateOfBirthInput("05/10/2016");
    expect(age).not.toBeNull();
    expect(age).toBeGreaterThanOrEqual(8);
    expect(age).toBeLessThanOrEqual(12);
    expect(ageFromDateOfBirthInput("05/10")).toBeNull();
  });
});

describe("studentSignupSchema", () => {
  it("normalises the email and date for a valid signup", () => {
    const parsed = studentSignupSchema.parse(validSignup);
    expect(parsed.email).toBe("ama@example.com");
    expect(parsed.dateOfBirth).toBe("2016-05-10");
    expect(parsed.lastName).toBe("Mensah");
  });

  it("turns an empty optional last name into null", () => {
    const parsed = studentSignupSchema.parse({ ...validSignup, lastName: "   " });
    expect(parsed.lastName).toBeNull();
  });

  it("requires a real date, at least one interest and consent", () => {
    const result = studentSignupSchema.safeParse({
      ...validSignup,
      dateOfBirth: "31/02/2010",
      learningInterests: [],
      consent: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = new Set(result.error.issues.map((issue) => issue.path[0]));
      expect(fields).toContain("dateOfBirth");
      expect(fields).toContain("learningInterests");
      expect(fields).toContain("consent");
    }
  });

  it("requires the two PIN entries to match", () => {
    const result = studentSignupSchema.safeParse({ ...validSignup, confirmPin: "2581" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === "confirmPin")).toBe(true);
    }
  });

  it("rejects a PIN made from the birth date", () => {
    const result = studentSignupSchema.safeParse({
      ...validSignup,
      pin: "1605",
      confirmPin: "1605",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === "pin")).toBe(true);
    }
  });

  it("rejects an unsupported learning language", () => {
    const result = studentSignupSchema.safeParse({
      ...validSignup,
      learningLanguage: "xx",
    });
    expect(result.success).toBe(false);
  });
});
