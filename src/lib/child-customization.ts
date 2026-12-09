import { z } from "zod";

import { AVATAR_IDS } from "@/lib/validation/parent";

export const CHILD_THEME_IDS = [
  "ember",
  "dark",
  "light",
  "savannah-gold",
  "ocean-blue",
  "forest-green",
  "berry-purple",
] as const;
export type ChildThemeId = (typeof CHILD_THEME_IDS)[number];

export const childCustomizationSchema = z.object({
  avatarId: z.enum(AVATAR_IDS).optional(),
  theme: z.enum(CHILD_THEME_IDS).optional(),
}).refine((value) => value.avatarId !== undefined || value.theme !== undefined);

export type ChildCustomizationInput = z.infer<typeof childCustomizationSchema>;

export function resolveChildTheme(value: string | null | undefined): ChildThemeId {
  return CHILD_THEME_IDS.includes(value as ChildThemeId) ? (value as ChildThemeId) : "dark";
}

export const CHILD_THEME_OPTIONS: Array<{
  id: ChildThemeId;
  label: string;
  description: string;
  previewClass: string;
  emoji: string;
}> = [
  { id: "ember", label: "Ember Warmth", description: "Soft coral, plum and indigo tones.", previewClass: "bg-[#fff8f6]", emoji: "🔥" },
  { id: "dark", label: "Night Sky", description: "A cosy dark learning space.", previewClass: "bg-[#0a0618]", emoji: "🌙" },
  { id: "light", label: "Bright Day", description: "A light and sunny learning space.", previewClass: "bg-[#d9d9e2]", emoji: "☀️" },
  { id: "savannah-gold", label: "Savannah Gold", description: "Warm sunshine and adventure.", previewClass: "bg-[#5b3a12]", emoji: "🌅" },
  { id: "ocean-blue", label: "Ocean Blue", description: "Cool waves and calm focus.", previewClass: "bg-[#0b3b5e]", emoji: "🌊" },
  { id: "forest-green", label: "Forest Green", description: "Fresh nature and growth.", previewClass: "bg-[#123d2a]", emoji: "🌿" },
  { id: "berry-purple", label: "Berry Purple", description: "Playful and bright.", previewClass: "bg-[#3b1a5a]", emoji: "🫐" },
];
