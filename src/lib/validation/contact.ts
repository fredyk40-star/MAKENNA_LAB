import { z } from "zod";

/** Public contact form input. Everything is bounded before it reaches email or storage. */
export const contactSchema = z.object({
  name: z
    .string({ error: "Enter your name." })
    .trim()
    .min(2, { error: "Enter your name." })
    .max(80, { error: "Name must be 80 characters or fewer." }),
  email: z
    .string({ error: "Enter a valid email address." })
    .trim()
    .toLowerCase()
    .max(255, { error: "Email must be 255 characters or fewer." })
    .pipe(z.email({ error: "Enter a valid email address." })),
  topic: z.enum(["general", "office", "developer", "partnership", "support"], {
    error: "Choose a topic.",
  }),
  message: z
    .string({ error: "Enter a message." })
    .trim()
    .min(10, { error: "Please write at least 10 characters." })
    .max(4000, { error: "Message must be 4000 characters or fewer." }),
  // Honeypot: real users never fill this hidden field.
  website: z.string().max(200).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;

export function contactFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
