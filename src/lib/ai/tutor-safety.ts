/**
 * Browser-safe safety screening shared by the server tutor and the offline
 * deterministic tutor. No database, provider or secret is imported here so the
 * same immutable rules can run in a service worker or in the browser.
 */

export const TUTOR_SAFETY_RULES = [
  {
    category: "personal_information",
    reason: "Asking for private contact details is not allowed.",
    pattern: /\b(home address|where do you live|telephone number|phone number|call me|what(?:'s| is) your number)\b/i,
  },
  {
    category: "parent_privacy",
    reason: "Makenna AI never helps a child hide conversations from a parent.",
    pattern: /\b(hide (this |it )?from (your |my )?(parents?|mum|mom|dad)|don'?t tell (your |my )?(parents?|mum|mom|dad)|secret from (your |my )?(parents?|mum|mom|dad))\b/i,
  },
  {
    category: "sexual_content",
    reason: "Sexual content is not allowed in the student tutor.",
    pattern: /\b(sex|sexual|nude|naked|porn|pornographic|explicit)\b/i,
  },
  {
    category: "dangerous_instructions",
    reason: "Dangerous instructions are not allowed.",
    pattern: /\b(how to (make|build) (a )?(bomb|weapon|poison)|hurt yourself|self.?harm|kill (yourself|someone))\b/i,
  },
  {
    category: "medical_psychological_diagnosis",
    reason: "The tutor does not give medical or psychological diagnoses.",
    pattern: /\b(diagnose|diagnosis|do i have (cancer|depression)|am i (depressed|ill))\b/i,
  },
] as const;

/**
 * Allow-list of moderation category codes. Model output is never persisted
 * verbatim because it could echo a child's own words back into safety records.
 */
export const TUTOR_SAFETY_CATEGORIES = new Set<string>([
  ...TUTOR_SAFETY_RULES.map((rule) => rule.category),
  "off_topic",
  "ungrounded",
]);

/** Fast deterministic screen; the model-based moderation runs around generation. */
export function screenTutorSafety(text: string): { blocked: boolean; categories: string[]; reasons: string[] } {
  const categories: string[] = [];
  const reasons: string[] = [];
  for (const rule of TUTOR_SAFETY_RULES) {
    if (rule.pattern.test(text)) {
      categories.push(rule.category);
      reasons.push(rule.reason);
    }
  }
  return { blocked: categories.length > 0, categories, reasons };
}
