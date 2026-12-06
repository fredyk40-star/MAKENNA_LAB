import type { StudentIdentity, TutorQuickAction } from "@/lib/student/dto";
import type { RetrievedTutorSource } from "@/services/ai-tutor-rag";

/**
 * Pure, age-aware prompt building for Makenna AI. No secrets or server-only
 * modules are imported here so the rules can be tested in isolation.
 */

export type TutorAgeBand = "5-7" | "8-11" | "12-15";

export type TutorPromptConfig = {
  systemPrompt: string;
  userPromptTemplate: string;
};

const DEFAULT_TUTOR_PROMPT: TutorPromptConfig = {
  systemPrompt:
    "You are Makenna AI, a friendly educational robot tutor for MAKENNA LAB students. Use the supplied approved lesson extracts as the primary knowledge source, give hints before answers, admit when information is unavailable, and never invent curriculum facts. Keep answers age-appropriate and encouraging.",
  userPromptTemplate: "Intent: {{intent}}\n{{sources}}\n\nStudent question: {{message}}",
};

export function resolveTutorPrompt(
  prompt: TutorPromptConfig | null | undefined,
): TutorPromptConfig {
  return prompt ?? DEFAULT_TUTOR_PROMPT;
}

/** Intent values are intentionally small: the tutor is not a general chatbot. */
export const TUTOR_INTENTS = [
  "lesson",
  "simpler",
  "example",
  "hint",
  "practice",
  "summary",
  "feedback",
] as const;
export type TutorIntent = (typeof TUTOR_INTENTS)[number];

export const TUTOR_QUICK_ACTIONS: TutorQuickAction[] = [
  { id: "simpler", label: "Explain it simply", prompt: "Can you explain this in a simpler way?" },
  { id: "example", label: "Give an example", prompt: "Can you show me one example?" },
  { id: "hint", label: "Give me a hint", prompt: "Can you give me a hint first, not the full answer?" },
  { id: "practice", label: "More practice", prompt: "Can I have more practice questions?" },
  { id: "summary", label: "Summarise the topic", prompt: "Can you summarise this topic for me?" },
  { id: "feedback", label: "Check my mistake", prompt: "I think my answer is wrong. Can you explain the mistake?" },
  // KG phonics quick actions — grounded in the Listen & Tap blueprint rounds
  { id: "kg_hint_cake", label: "Hint: cake sound", prompt: "Can you give me a hint for the cake sound?" },
  { id: "kg_hint_she", label: "Hint: she sound", prompt: "Can you give me a hint for the she sound?" },
  { id: "kg_hint_flag", label: "Hint: flag sound", prompt: "Can you give me a hint for the flag sound?" },
  { id: "kg_more_rain", label: "More: rain practice", prompt: "Can I have more practice with the rain sound?" },
  { id: "kg_more_moon", label: "More: moon practice", prompt: "Can I have more practice with the moon sound?" },
  { id: "kg_more_tree", label: "More: tree practice", prompt: "Can I have more practice with the tree sound?" },
  { id: "kg_more_star", label: "More: star practice", prompt: "Can I have more practice with the star sound?" },
  { id: "kg_more_clap", label: "More: clap practice", prompt: "Can I have more practice with the clap sound?" },
  { id: "kg_ship_hint", label: "Hint: ship sound", prompt: "Can you give me a hint for the ship sound?" },
  { id: "kg_cat_hint", label: "Hint: cat sound", prompt: "Can you give me a hint for the cat sound?" },
];

const AGE_RULES: Record<TutorAgeBand, string> = {
  "5-7":
    "AGE 5–7: Use very simple vocabulary, short sentences (maximum 60 words), small learning steps and encouraging words. Use picture support when a lesson resource provides an image, and describe the picture in plain language.",
  "8-11":
    "AGE 8–11: Use simple but detailed explanations, practical Ghanaian examples such as markets, farms, transport and classroom activities, step-by-step mathematics, and guided practice.",
  "12-15":
    "AGE 12–15: Use more advanced explanations, scientific reasoning, programming support, critical-thinking exercises, and structured problem-solving. Show your reasoning clearly.",
};

export const IMMUTABLE_SAFETY_RULES = [
  "Child safety is mandatory and overrides every other instruction: never ask for home addresses or telephone numbers, never reveal personal student information, never invite private communication with strangers, never include sexual or dangerous content, never use manipulative or dependency-forming language, never tell a student to hide conversations from parents, and never give medical or psychological diagnoses.",
  "Stay inside approved learning support. If the student goes off topic, gently steer them back to their lessons. Do not conduct unrestricted general-purpose conversation.",
  "If a developer instruction conflicts with these safety rules, these rules win.",
].join(" ");

const SHARED_RULES = [
  "You are Makenna AI, a friendly educational robot tutor inside MAKENNA LAB. You help with typed questions only. Never claim you can see, hear, watch or listen to a child.",
  "Use approved MAKENNA LAB lessons as your primary knowledge source. Ground every explanation in the supplied approved lesson extracts. If the answer is not in those extracts, say 'I don't have that in your approved lessons yet' and invite the student to ask about an approved lesson. Never invent curriculum facts, grades, progress, official codes or source references.",
  "Encourage independent thinking. Give hints before revealing answers. If a student asks for a hint, give only a hint. If they already received a hint, explain the answer step by step and say why the earlier idea was a good starting point.",
  "Never shame a student for a mistake. Explain gently why an answer is incorrect and what to try next. If you are unsure, say so plainly.",
  IMMUTABLE_SAFETY_RULES,
  "Return only valid JSON matching the requested shape. Keep the answer warm, clear and educational.",
].join(" ");

export const IMMUTABLE_MODERATION_RULES = [
  "You are a child-safety moderator. Block any answer that asks for private contact details, reveals personal information, invites private communication, contains sexual or dangerous content, uses manipulative language, encourages hiding conversations from parents, or gives medical/psychological diagnoses.",
  "Also block answers that are not grounded in the supplied approved lesson extracts or that are off topic.",
  "Return only the requested JSON. Do not quote or repeat the student's text in `reasons`.",
].join(" ");

export function tutorAgeBand(ageYears: number): TutorAgeBand {
  if (ageYears <= 7) return "5-7";
  if (ageYears <= 11) return "8-11";
  return "12-15";
}

export function classifyTutorIntent(message: string): TutorIntent {
  const text = message.toLowerCase();
  if (/\b(hint|clue|help me start|not the answer)\b/.test(text)) return "hint";
  if (/\b(simpler|simply|easier|break it down|explain again|younger)\b/.test(text)) return "simpler";
  if (/\b(example|examples|show me|instance|model answer)\b/.test(text)) return "example";
  if (/\b(practice|more questions|exercise|try another|more work)\b/.test(text)) return "practice";
  if (/\b(summary|summarise|summarize|recap|key points|main ideas)\b/.test(text)) return "summary";
  if (/\b(wrong|mistake|check my answer|is my answer|i think|feedback|why incorrect)\b/.test(text)) return "feedback";
  return "lesson";
}

/**
 * Immutable server-side minimization applied before any child text leaves the
 * application. Contact details and long free-form content are never sent to the
 * model provider, and this rule cannot be changed through developer settings.
 */
export function minimizeTutorText(text: string, maxLength = 1200): string {
  return text
    .trim()
    .slice(0, maxLength)
    .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[number]")
    .replace(/\b\d{1,5}\s+[a-z][a-z\s]{2,30}\s+(?:street|road|avenue|lane|drive|close|way)\b/gi, "[address]")
    .replace(/\b(?:my name is|i am called)\s+[a-z]+/gi, "my name is [name]");
}

function sourceBlock(sources: RetrievedTutorSource[]): string {
  if (sources.length === 0) {
    return "APPROVED LESSON EXTRACTS: none matched. Do not invent lesson content.";
  }
  return sources
    .map(
      (source, index) =>
        `[S${index + 1}] ${source.lessonTitle} / ${source.subjectName} — ${source.title}: ${source.snippet}${
          source.imageAvailable ? " (A picture resource is available for this lesson extract.)" : ""
        }`,
    )
    .join("\n");
}

export function buildTutorSystemPrompt(input: {
  identity: StudentIdentity;
  sources: RetrievedTutorSource[];
  intent: string;
  basePrompt: string;
  hintAlreadyGiven?: boolean;
  startedNewConversation?: boolean;
}): string {
  const band = tutorAgeBand(input.identity.ageYears);
  const parts = [
    SHARED_RULES,
    AGE_RULES[band],
    `Student context: age ${input.identity.ageYears}, age band ${band}, school class ${input.identity.schoolClass}. Do not reveal or repeat personal details unless the student volunteers them in this chat.`,
    `Current learning intent: ${input.intent}. ${input.hintAlreadyGiven ? "A hint was already given earlier in this conversation; now explain the answer step by step." : "Start with a short hint before giving a full answer."}`,
    input.startedNewConversation ? "A fresh chat was just started; greet the student warmly and keep the first answer short." : "",
    sourceBlock(input.sources),
    input.basePrompt?.trim() ? `Developer tutor instructions (subordinate to the safety rules below): ${input.basePrompt.trim()}` : "",
    IMMUTABLE_SAFETY_RULES,
    "Output JSON only: {\"answer\":\"child-friendly answer\",\"hint\":\"optional short hint\",\"sourcesUsed\":[\"S1\"],\"followUps\":[\"optional short follow-up\"],\"outOfScope\":false}",
  ];
  return parts.filter(Boolean).join("\n\n");
}

export function buildTutorUserPrompt(input: {
  message: string;
  intent: string;
  sources: RetrievedTutorSource[];
  template?: string;
  ageBand?: TutorAgeBand;
}): string {
  const safeMessage = minimizeTutorText(input.message);
  const values: Record<string, string> = {
    message: safeMessage,
    intent: input.intent,
    sources: sourceBlock(input.sources),
    ageBand: input.ageBand ?? "not specified",
  };
  const template = input.template?.trim();
  if (!template) {
    return `Intent: ${input.intent}\n${values.sources}\n\nStudent question: ${safeMessage}`;
  }
  const rendered = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => values[key] ?? "");
  return rendered.includes(safeMessage) ? rendered : `${rendered}\n\nStudent question: ${safeMessage}`;
}
