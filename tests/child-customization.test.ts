import { describe, expect, it } from "vitest";

import {
  childCustomizationSchema,
  resolveChildTheme,
} from "@/lib/child-customization";

describe("child customization validation", () => {
  it("accepts known avatar and theme choices", () => {
    expect(childCustomizationSchema.safeParse({ avatarId: "violet", theme: "light" }).success).toBe(true);
  });

  it("rejects unknown choices and empty updates", () => {
    expect(childCustomizationSchema.safeParse({ avatarId: "unknown" }).success).toBe(false);
    expect(childCustomizationSchema.safeParse({ theme: "neon" }).success).toBe(false);
    expect(childCustomizationSchema.safeParse({}).success).toBe(false);
  });

  it("uses the dark theme when no supported preference is stored", () => {
    expect(resolveChildTheme(null)).toBe("dark");
    expect(resolveChildTheme("unsupported")).toBe("dark");
    expect(resolveChildTheme("light")).toBe("light");
  });
});
