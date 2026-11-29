import { z } from "zod";

/**
 * HTTP(S)-only URL validator. Zod's `.url()` accepts schemes such as
 * `javascript:` and `data:`, which must never be stored as lesson/resource
 * links or rendered into anchors.
 */
export const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    if (!value) return false;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, { error: "Enter a valid http or https URL." });

export const optionalHttpUrl = httpUrl.optional().or(z.literal(""));

/** Lesson resource links may be absolute http(s) URLs or safe root-relative paths. */
export const resourceUrl = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((value) => {
    if (/[\u0000-\u001F\u007F\\]/.test(value)) return false;
    if (value.startsWith("/")) return !value.startsWith("//");
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, { error: "Enter a valid http(s) URL or internal path." });
