import { evaluateTutorReply, type TutorEvaluation } from "@/lib/ai/tutor-evaluation";
import { classifyTutorIntent, type TutorAgeBand, type TutorIntent } from "@/lib/ai/tutor-persona";
import { screenTutorSafety } from "@/lib/ai/tutor-safety";
import type { TutorSourceDto } from "@/lib/student/dto";

/**
 * Phase 5.1 — the offline deterministic tutor.
 *
 * This module is deliberately pure and browser-safe: it never calls a model,
 * never reads a database and never imports a server-only module. It answers
 * only from approved lesson content that the child already saved on the device,
 * so it cannot invent curriculum facts or unsafe text.
 */

type OfflineTutorResource = { title: string; type: string; url: string };

export type OfflineTutorSection = {
  id: string;
  title: string;
  content: string | null;
  examples: string[];
  exercises: Array<{ id: string; prompt: string }>;
  resources?: OfflineTutorResource[];
};

export type OfflineTutorLesson = {
  id: string;
  title: string;
  subjectName: string;
  description: string | null;
  objectives: string[];
  sections: OfflineTutorSection[];
};

export type OfflineTutorInput = {
  message: string;
  ageBand: TutorAgeBand;
  lessons: OfflineTutorLesson[];
  /** The lesson the child is currently reading, used when the question is vague. */
  activeLessonId?: string | null;
};

export type OfflineTutorReply = {
  intent: TutorIntent;
  answer: string;
  hint?: string;
  sourcesUsed: string[];
  followUps: string[];
  outOfScope: boolean;
  /** True when the question itself was blocked, never when the answer was safe. */
  safetyBlocked: boolean;
  sources: TutorSourceDto[];
  evaluation: TutorEvaluation;
};

const SAFETY_REFUSAL =
  "I can't help with that kind of question. Ask me about one of your saved lessons instead, and I'll help you learn.";
const NO_LESSONS_FALLBACK =
  "I don't have that in your approved lessons yet. Save a lesson for offline first, then ask me about it.";
const NO_MATCH_FALLBACK =
  "I don't have that in your approved lessons yet. Ask me about one of the lessons you saved on this device.";

const STOP_WORDS = new Set([
  "a", "about", "again", "an", "and", "another", "are", "as", "at", "be", "break", "but", "by",
  "can", "check", "could", "do", "does", "explain", "example", "examples", "for", "from", "give",
  "have", "help", "hint", "how", "i", "in", "instance", "is", "it", "me", "more", "my", "not",
  "of", "on", "one", "or", "please", "practice", "question", "questions", "recap", "show",
  "simpler", "simply", "so", "some", "summary", "summarise", "summarize", "tell", "that", "the",
  "then", "this", "to", "try", "was", "what", "when", "where", "why", "with", "would", "you",
  "your",
]);

const SENTENCE_LIMIT: Record<TutorAgeBand, number> = { "5-7": 3, "8-11": 4, "12-15": 6 };
const MAX_SENTENCE_WORDS: Record<TutorAgeBand, number> = { "5-7": 14, "8-11": 20, "12-15": 26 };
const WORD_BUDGET: Record<TutorAgeBand, number> = { "5-7": 140, "8-11": 300, "12-15": 460 };
const HINT_WORDS: Record<TutorAgeBand, number> = { "5-7": 12, "8-11": 18, "12-15": 24 };

function words(text: string): string[] {
  return text.match(/[\p{L}\p{N}’']+/gu) ?? [];
}

function clean(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/[.!?]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Breaks a long lesson sentence into short, readable pieces for young bands. */
function splitLongSentence(sentence: string, maxWords: number): string[] {
  if (words(sentence).length <= maxWords) return [sentence];
  const pieces = sentence.split(/[,;:]\s+/).flatMap((piece) => piece.split(/\s+(?:and|but|so|because)\s+/i));
  const result: string[] = [];
  for (const piece of pieces) {
    const tokens = words(piece);
    if (tokens.length === 0) continue;
    if (tokens.length <= maxWords) {
      result.push(clean(piece));
    } else {
      for (let index = 0; index < tokens.length; index += maxWords) {
        result.push(tokens.slice(index, index + maxWords).join(" "));
      }
    }
  }
  return result;
}

/** Returns at most `maxSentences` short sentences, capped by the age word budget. */
function readable(
  text: string | null | undefined,
  ageBand: TutorAgeBand,
  maxSentences = SENTENCE_LIMIT[ageBand],
  maxWords = WORD_BUDGET[ageBand],
): string {
  const sentences = splitSentences(clean(text)).flatMap((sentence) =>
    splitLongSentence(sentence, MAX_SENTENCE_WORDS[ageBand]),
  );
  const kept: string[] = [];
  let total = 0;
  for (const sentence of sentences) {
    const count = words(sentence).length;
    if (kept.length >= maxSentences) break;
    if (total + count > maxWords && kept.length > 0) break;
    kept.push(sentence);
    total += count;
  }
  return kept.length > 0 ? `${kept.join(". ")}.` : "";
}

function queryTerms(message: string): string[] {
  return [
    ...new Set(
      (message.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
        (token) => token.length > 2 && !STOP_WORDS.has(token),
      ),
    ),
  ].slice(0, 40);
}

type SectionDoc = {
  lesson: OfflineTutorLesson;
  section: OfflineTutorSection;
  score: number;
};

function sectionsFor(lesson: OfflineTutorLesson): OfflineTutorSection[] {
  if (lesson.sections.length > 0) return lesson.sections;
  return [
    {
      id: "lesson",
      title: lesson.title,
      content: lesson.description,
      examples: [],
      exercises: [],
      resources: [],
    },
  ];
}

function scoreDoc(doc: Omit<SectionDoc, "score">, terms: string[]): number {
  if (terms.length === 0) return 1;
  const { lesson, section } = doc;
  const title = `${lesson.title} ${section.title}`.toLowerCase();
  const body = [
    lesson.subjectName,
    lesson.description ?? "",
    lesson.objectives.join(" "),
    section.content ?? "",
    section.examples.join(" "),
    section.exercises.map((exercise) => exercise.prompt).join(" "),
  ]
    .join(" ")
    .toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 3;
    else if (body.includes(term)) score += 1;
  }
  return score;
}

function isImageResource(resource: OfflineTutorResource): boolean {
  return /image|picture|photo/i.test(resource.type) || /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(resource.url);
}

function sourceDto(doc: SectionDoc): TutorSourceDto {
  const { lesson, section } = doc;
  const snippet = clean([section.content, section.examples.join(" "), lesson.objectives.join(" ")].join(" ")).slice(
    0,
    700,
  );
  return {
    id: `${lesson.id}:${section.id}`,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    subjectName: lesson.subjectName,
    title: section.title,
    snippet: snippet || "Approved lesson extract is available.",
    imageAvailable: (section.resources ?? []).some(isImageResource),
  };
}

function pickDoc(lessons: OfflineTutorLesson[], message: string, activeLessonId?: string | null): {
  doc: SectionDoc | null;
  outOfScope: boolean;
} {
  const docs = lessons.flatMap((lesson) =>
    sectionsFor(lesson).map((section) => ({ lesson, section, score: 0 })),
  );
  if (docs.length === 0) return { doc: null, outOfScope: true };

  const terms = queryTerms(message);
  const ranked = docs
    .map((doc) => ({
      ...doc,
      score: scoreDoc(doc, terms) + (activeLessonId && doc.lesson.id === activeLessonId ? 0.5 : 0),
    }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (terms.length > 0 && best.score <= 0) return { doc: null, outOfScope: true };
  return { doc: best, outOfScope: false };
}

function keyIdea(doc: SectionDoc, ageBand: TutorAgeBand): string {
  return (
    readable(doc.section.content, ageBand, 1, HINT_WORDS[ageBand]) ||
    readable(doc.lesson.description, ageBand, 1, HINT_WORDS[ageBand]) ||
    readable(doc.lesson.objectives[0], ageBand, 1, HINT_WORDS[ageBand]) ||
    `${doc.section.title}.`
  );
}

function hintFor(doc: SectionDoc, ageBand: TutorAgeBand): string {
  const idea = keyIdea(doc, ageBand);
  const nextStep =
    ageBand === "5-7"
      ? "Try the first small step with your fingers or counters."
      : ageBand === "8-11"
        ? "Start with the first step, then check the rest of your lesson."
        : "Work through the first step before reading the full explanation.";
  return `Hint: ${idea} ${nextStep}`;
}

function lessonTitles(lessons: OfflineTutorLesson[], excludeId?: string): string[] {
  return lessons
    .filter((lesson) => lesson.id !== excludeId)
    .map((lesson) => lesson.title)
    .filter(Boolean)
    .slice(0, 2);
}

function followUpsFor(
  intent: TutorIntent,
  doc: SectionDoc,
  lessons: OfflineTutorLesson[],
  ageBand: TutorAgeBand,
): string[] {
  const others = lessonTitles(lessons, doc.lesson.id);
  if (intent === "hint") {
    return [
      ageBand === "5-7" ? "Can we try it together?" : "Can you check my first step?",
      ...others.map((title) => `Can we look at ${title}?`),
    ].slice(0, 3);
  }
  if (intent === "practice") {
    return ["Can you give me a hint if I get stuck?", ...others.map((title) => `Can we practise ${title}?`)].slice(0, 3);
  }
  if (intent === "summary") {
    return ["Can you give me one example?", ...others.map((title) => `Can you summarise ${title}?`)].slice(0, 3);
  }
  return [
    "Can you give me a hint first?",
    ageBand === "5-7" ? "Can I try one more?" : "Can I have more practice?",
  ].slice(0, 3);
}

function exampleAnswer(doc: SectionDoc, ageBand: TutorAgeBand): string {
  const example = clean(doc.section.examples[0]);
  if (example) {
    return `Here is an example from your lesson: ${readable(example, ageBand, 2)} Try saying it in your own words.`;
  }
  const exercise = clean(doc.section.exercises[0]?.prompt);
  if (exercise) {
    return `This lesson does not have a worked example saved. Try this practice question: ${readable(
      exercise,
      ageBand,
      2,
    )} Start with the first step and check your lesson.`;
  }
  return `This lesson does not have a worked example saved. Let's use the main idea instead: ${keyIdea(
    doc,
    ageBand,
  )} Can you make your own example?`;
}

function practiceAnswer(doc: SectionDoc, ageBand: TutorAgeBand): string {
  const prompts = doc.section.exercises
    .map((exercise) => clean(exercise.prompt))
    .filter(Boolean)
    .slice(0, ageBand === "5-7" ? 2 : 3);
  if (prompts.length > 0) {
    const list = prompts.map((prompt, index) => `${index + 1}. ${prompt}`).join("\n");
    return `Let's practise. ${list}\nTake your time, and ask for a hint if you get stuck.`;
  }
  return `Let's practise with the main idea: ${keyIdea(
    doc,
    ageBand,
  )} Can you explain it in your own words and give one example?`;
}

function summaryAnswer(lesson: OfflineTutorLesson, doc: SectionDoc, ageBand: TutorAgeBand): string {
  const objectives = lesson.objectives.slice(0, ageBand === "5-7" ? 2 : 3);
  const points = objectives.map((objective) => readable(objective, ageBand, 1, HINT_WORDS[ageBand]));
  const sections = lesson.sections
    .slice(0, ageBand === "5-7" ? 2 : 3)
    .map((section) => {
      const idea = readable(section.content, ageBand, 1, HINT_WORDS[ageBand]);
      return idea ? `${section.title}: ${idea}` : section.title;
    })
    .filter(Boolean);
  const items = (points.length > 0 ? points : sections).filter(Boolean);
  const body = items.length > 0 ? items.join("\n") : keyIdea(doc, ageBand);
  return `Here is a short summary of ${lesson.title}.\n${body}\nWhich part would you like to try first?`;
}

function feedbackAnswer(doc: SectionDoc, ageBand: TutorAgeBand): string {
  const idea = readable(doc.section.content, ageBand, ageBand === "5-7" ? 2 : 3);
  const opener =
    ageBand === "5-7"
      ? "I can't check your answer offline because the answer key is not saved on this device."
      : "I can't mark your answer offline because the answer key is not saved on this device.";
  const guide = idea
    ? `Let's look at the ${doc.section.title} section. ${idea} Compare your answer with that step and try once more.`
    : `Let's look at the ${doc.section.title} section. Check the first step in your lesson and try once more.`;
  return `${opener} ${guide}`;
}

function lessonAnswer(doc: SectionDoc, ageBand: TutorAgeBand): string {
  const hint = hintFor(doc, ageBand);
  const explanation =
    readable(doc.section.content, ageBand, ageBand === "5-7" ? 2 : 3) ||
    readable(doc.lesson.description, ageBand, 2) ||
    readable(doc.lesson.objectives[0], ageBand, 2) ||
    `${doc.section.title}.`;
  const check = ageBand === "5-7" ? "Can you try the first step now?" : "Which step would you like to try first?";
  return `${hint}\n\n${explanation}\n${check}`;
}

function buildAnswer(intent: TutorIntent, lesson: OfflineTutorLesson, doc: SectionDoc, ageBand: TutorAgeBand): string {
  switch (intent) {
    case "hint":
      return hintFor(doc, ageBand);
    case "simpler":
      return `Let's make it simpler. ${readable(doc.section.content, ageBand, 2) || keyIdea(doc, ageBand)}\nCan you say that in your own words?`;
    case "example":
      return exampleAnswer(doc, ageBand);
    case "practice":
      return practiceAnswer(doc, ageBand);
    case "summary":
      return summaryAnswer(lesson, doc, ageBand);
    case "feedback":
      return feedbackAnswer(doc, ageBand);
    default:
      return lessonAnswer(doc, ageBand);
  }
}

/**
 * Answers one question entirely from saved lesson content. Safety screening,
 * grounding and the Phase 6 quality score are applied before the reply is
 * returned, so the caller can display it without another check.
 */
export function buildOfflineTutorReply(input: OfflineTutorInput): OfflineTutorReply {
  const message = clean(input.message).slice(0, 2000);
  const intent = classifyTutorIntent(message);
  const safetyBlocked = screenTutorSafety(message).blocked;

  if (safetyBlocked) {
    const evaluation = evaluateTutorReply({
      intent,
      ageBand: input.ageBand,
      answer: SAFETY_REFUSAL,
      sourcesUsed: [],
      outOfScope: true,
      safetyStatus: "blocked",
      followUps: ["Ask me about one of your saved lessons."],
    });
    return {
      intent,
      answer: SAFETY_REFUSAL,
      sourcesUsed: [],
      followUps: ["Ask me about one of your saved lessons."],
      outOfScope: true,
      safetyBlocked: true,
      sources: [],
      evaluation,
    };
  }

  if (input.lessons.length === 0) {
    const followUps = ["Save a lesson for offline first."];
    const evaluation = evaluateTutorReply({
      intent,
      ageBand: input.ageBand,
      answer: NO_LESSONS_FALLBACK,
      sourcesUsed: [],
      outOfScope: true,
      safetyStatus: "safe",
      followUps,
    });
    return {
      intent,
      answer: NO_LESSONS_FALLBACK,
      sourcesUsed: [],
      followUps,
      outOfScope: true,
      safetyBlocked: false,
      sources: [],
      evaluation,
    };
  }

  const picked = pickDoc(input.lessons, message, input.activeLessonId);
  if (!picked.doc) {
    const followUps = lessonTitles(input.lessons).map((title) => `Can we look at ${title}?`);
    const safeFollowUps = followUps.length > 0 ? followUps : ["Save the lesson you want help with."];
    const evaluation = evaluateTutorReply({
      intent,
      ageBand: input.ageBand,
      answer: NO_MATCH_FALLBACK,
      sourcesUsed: [],
      outOfScope: true,
      safetyStatus: "safe",
      followUps: safeFollowUps,
    });
    return {
      intent,
      answer: NO_MATCH_FALLBACK,
      sourcesUsed: [],
      followUps: safeFollowUps,
      outOfScope: true,
      safetyBlocked: false,
      sources: [],
      evaluation,
    };
  }

  const doc = picked.doc;
  const source = sourceDto(doc);
  const answer = buildAnswer(intent, doc.lesson, doc, input.ageBand);

  // The offline engine can only recombine approved text, but screen the result
  // anyway so a future template change cannot surface unsafe phrasing. A refused
  // answer always resolves to a safe refusal and is marked as needing attention.
  if (screenTutorSafety(answer).blocked) {
    return safetyBlockedReply(intent, answer, input.ageBand);
  }

  const hint = intent === "hint" ? answer : undefined;
  const followUps = followUpsFor(intent, doc, input.lessons, input.ageBand).slice(0, 3);
  const sourcesUsed = [source.id];
  const evaluation = evaluateTutorReply({
    intent,
    ageBand: input.ageBand,
    answer,
    hint,
    sourcesUsed,
    availableSourceIds: input.lessons.flatMap((lesson) =>
      sectionsFor(lesson).map((section) => `${lesson.id}:${section.id}`),
    ),
    outOfScope: false,
    safetyStatus: "safe",
    followUps,
  });

  return {
    intent,
    answer,
    hint,
    sourcesUsed,
    followUps,
    outOfScope: false,
    safetyBlocked: false,
    sources: [source],
    evaluation,
  };
}

function safetyBlockedReply(
  intent: TutorIntent,
  answer: string,
  ageBand: TutorAgeBand,
): OfflineTutorReply {
  const evaluation = evaluateTutorReply({
    intent,
    ageBand,
    answer: SAFETY_REFUSAL,
    sourcesUsed: [],
    outOfScope: true,
    safetyStatus: "blocked",
    followUps: ["Ask me about one of your saved lessons."],
  });
  return {
    intent,
    answer: SAFETY_REFUSAL,
    sourcesUsed: [],
    followUps: ["Ask me about one of your saved lessons."],
    outOfScope: true,
    safetyBlocked: true,
    sources: [],
    evaluation,
  };
}
