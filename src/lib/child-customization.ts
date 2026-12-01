import { z } from "zod";

import { AVATAR_IDS } from "@/lib/validation/parent";

export const CHILD_THEME_IDS = ["dark", "light"] as const;
export type ChildThemeId = (typeof CHILD_THEME_IDS)[number];

export const childCustomizationSchema = z.object({
  avatarId: z.enum(AVATAR_IDS).optional(),
  theme: z.enum(CHILD_THEME_IDS).optional(),
}).refine((value) => value.avatarId !== undefined || value.theme !== undefined);

export type ChildCustomizationInput = z.infer<typeof childCustomizationSchema>;

export function resolveChildTheme(value: string | null | undefined): ChildThemeId {
  return value === "light" ? "light" : "dark";
}
