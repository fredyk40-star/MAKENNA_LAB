import "server-only";

import { asc, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";
import { buildListenTapSession, listenTapTopicIndexes } from "@/lib/kg/listen-tap";
import {
  curricula,
  lessonObjectives,
  lessonResources,
  lessons,
  lessonSections,
  subjects,
} from "@/lib/db/schema";
import type { StudentIdentity } from "@/lib/student/dto";
import { visibleLessonCondition } from "@/services/student";

/**
 * Retrieval-augmented generation for Makenna AI. Only lessons a student can
 * already see through the Phase 8/9 publishing, age, class and curriculum rules
 * are eligible. No embedding service is required for this catalog-sized set.
 */

export type RetrievedTutorSource = {
  id: string;
  lessonId: string;
  lessonTitle: string;
  subjectName: string;
  title: string;
  snippet: string;
  imageAvailable: boolean;
};

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "but", "by", "can", "could", "do", "does",
  "explain", "for", "from", "give", "have", "help", "how", "i", "in", "is", "it", "me", "my",
  "of", "on", "or", "please", "show", "that", "the", "this", "to", "was", "what", "when", "why",
  "with", "you", "your",
]);

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token))
    .slice(0, 40);
}

function scoreText(text: string, terms: string[]): number {
  const lower = text.toLowerCase();
  return terms.reduce((total, term) => total + (lower.includes(term) ? 1 : 0), 0);
}

function isImageResource(type: string, url: string): boolean {
  return /image|picture|photo/i.test(type) || /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(url);
}

function objectiveText(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 240) : "";
}

export async function retrieveApprovedLessons(
  identity: StudentIdentity,
  message: string,
  limit = 3,
): Promise<RetrievedTutorSource[]> {
  const terms = tokens(message);
  const candidates = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      description: lessons.description,
      subjectName: subjects.name,
    })
    .from(lessons)
    .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
    .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
    .where(visibleLessonCondition(identity))
    .orderBy(asc(lessons.sortOrder))
    .limit(60);

  if (candidates.length === 0) return [];

  const ranked = candidates
    .map((row) => ({
      row,
      score: terms.length === 0 ? 1 : scoreText(`${row.title} ${row.description ?? ""} ${row.subjectName}`, terms),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const lessonIds = ranked.map((item) => item.row.id);

  const [sectionRows, objectiveRows] = await Promise.all([
    db
      .select({
        id: lessonSections.id,
        lessonId: lessonSections.lessonId,
        title: lessonSections.title,
        content: lessonSections.content,
        examples: lessonSections.examples,
        position: lessonSections.position,
      })
      .from(lessonSections)
      .where(inArray(lessonSections.lessonId, lessonIds))
      .orderBy(asc(lessonSections.position)),
    db
      .select({ lessonId: lessonObjectives.lessonId, description: lessonObjectives.description })
      .from(lessonObjectives)
      .where(inArray(lessonObjectives.lessonId, lessonIds)),
  ]);

  const sectionIds = sectionRows.map((row) => row.id);
  const resourceRows = sectionIds.length
    ? await db
        .select({ sectionId: lessonResources.lessonSectionId, type: lessonResources.type, url: lessonResources.url })
        .from(lessonResources)
        .where(inArray(lessonResources.lessonSectionId, sectionIds))
    : [];

  const sources: Array<RetrievedTutorSource & { score: number }> = [];
  for (const item of ranked) {
    const sections = sectionRows.filter((row) => row.lessonId === item.row.id);
    const bestSection = terms.length
      ? [...sections].sort(
          (a, b) =>
            scoreText(`${b.title} ${b.content ?? ""} ${b.examples ?? ""}`, terms) -
            scoreText(`${a.title} ${a.content ?? ""} ${a.examples ?? ""}`, terms),
        )[0]
      : sections[0];
    const sectionScore = bestSection ? scoreText(`${bestSection.title} ${bestSection.content ?? ""} ${bestSection.examples ?? ""}`, terms) : 0;
    const objectives = objectiveRows
      .filter((row) => row.lessonId === item.row.id)
      .map((row) => objectiveText(row.description))
      .filter(Boolean);
    const parts = [
      bestSection?.content,
      bestSection?.examples,
      ...objectives,
      item.row.description,
    ]
      .filter((value): value is string => Boolean(value && value.trim()))
      .map((value) => value.replace(/\s+/g, " ").trim())
      .join(" ")
      .slice(0, 700);
    const imageAvailable = resourceRows.some(
      (resource) =>
        (!bestSection || resource.sectionId === bestSection.id) && isImageResource(resource.type, resource.url),
    );

    sources.push({
      id: `${item.row.id}:${bestSection?.id ?? "lesson"}`,
      lessonId: item.row.id,
      lessonTitle: item.row.title,
      subjectName: item.row.subjectName,
      title: bestSection?.title ?? item.row.title,
      snippet: parts || "Approved lesson extract is available.",
      imageAvailable,
      score: item.score + sectionScore,
    });
  }

  return sources
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(limit, 5)))
    .map((source) => ({
      id: source.id,
      lessonId: source.lessonId,
      lessonTitle: source.lessonTitle,
      subjectName: source.subjectName,
      title: source.title,
      snippet: source.snippet,
      imageAvailable: source.imageAvailable,
    }));
}

/**
 * Tutor sources grounded in the reviewed KG Listen & Tap blueprint rounds
 * (for example the phonics sound groups and blending topics). The student's
 * class maps onto the KG level band (KG1 -> kg1, KG2 -> kg2) and only ready
 * topics with reviewed rounds are eligible, mirroring the student activity
 * catalogue.
 */
export async function retrieveKgTutorSources(
  identity: StudentIdentity,
  message: string,
  limit = 3,
): Promise<RetrievedTutorSource[]> {
  const levelId: KgLevelId | null =
    identity.schoolClass === "KG1" ? "kg1" : identity.schoolClass === "KG2" ? "kg2" : null;
  if (!levelId) return [];

  const terms = tokens(message);
  const scored: Array<RetrievedTutorSource & { score: number }> = [];

  for (const area of KG_LEVELS[levelId].areas) {
    for (const topicIndex of listenTapTopicIndexes(levelId, area.id)) {
      const session = buildListenTapSession(levelId, area.id, topicIndex);
      if (!session) continue;
      const topic = area.topics[topicIndex] ?? session.title;
      for (let i = 0; i < session.rounds.length; i += 1) {
        const roundItem = session.rounds[i];
        const haystack = `${roundItem.prompt} ${roundItem.choices.map((choice) => `${choice.id} ${choice.label}`).join(" ")}`;
        const score = terms.length === 0 ? 1 : scoreText(haystack, terms);
        if (score > 0) {
          scored.push({
            id: `kg-${levelId}-${area.id}-${topicIndex}-r${i + 1}`,
            lessonId: `kg-${levelId}-${area.id}`,
            lessonTitle: `KG ${levelId.toUpperCase()} · ${area.title}`,
            subjectName: "KG",
            title: topic,
            snippet: `${roundItem.prompt} Suggested tap: ${
              roundItem.choices.find((choice) => choice.id === roundItem.answerId)?.label ?? roundItem.answerId
            }.`,
            imageAvailable: false,
            score,
          });
        }
      }
    }
  }

  const top = scored.sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.min(limit, 5)));
  return top.map((source) => ({
    id: source.id,
    lessonId: source.lessonId,
    lessonTitle: source.lessonTitle,
    subjectName: source.subjectName,
    title: source.title,
    snippet: source.snippet,
    imageAvailable: source.imageAvailable,
  }));
}

const SAFETY_RULES = [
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
  ...SAFETY_RULES.map((rule) => rule.category),
  "off_topic",
  "ungrounded",
]);

/** Fast deterministic screen; the model-based moderation runs around generation. */
export function screenTutorSafety(text: string): { blocked: boolean; categories: string[]; reasons: string[] } {
  const categories: string[] = [];
  const reasons: string[] = [];
  for (const rule of SAFETY_RULES) {
    if (rule.pattern.test(text)) {
      categories.push(rule.category);
      reasons.push(rule.reason);
    }
  }
  return { blocked: categories.length > 0, categories, reasons };
}
