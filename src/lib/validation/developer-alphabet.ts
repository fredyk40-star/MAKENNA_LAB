import { z } from "zod";

export const alphabetLetterInputSchema = z.object({
  uppercase: z.string().trim().length(1, "Use exactly one uppercase character."),
  lowercase: z.string().trim().length(1, "Use exactly one lowercase character."),
  name: z.string().trim().min(1, "Letter name is required.").max(60),
  ipa: z.string().trim().min(1, "Sound is required.").max(30),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
});

const optionalExampleText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const alphabetExampleInputSchema = z.object({
  word: z.string().trim().min(1, "Example word is required.").max(60),
  description: optionalExampleText(500),
  imageUrl: optionalExampleText(255),
  audioUrl: optionalExampleText(255),
});
