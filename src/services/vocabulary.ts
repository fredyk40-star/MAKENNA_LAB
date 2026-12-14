import "server-only";

import { randomUUID } from "node:crypto";

import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { notificationEvents, studentNotifications, vocabularyProgress, vocabularyWords } from "@/lib/db/schema";
import { isDuplicateKeyError } from "@/lib/notifications/idempotency";
import { sendPushToChild } from "@/services/push";

export type VocabularyWordDto = {
  id: string;
  word: string;
  partOfSpeech: string | null;
  definition: string;
  exampleSentence: string | null;
  pronunciation: string | null;
  usageTip: string | null;
  synonyms: string[];
  category: string | null;
  difficultyLevel: number;
  emoji: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
  isLearned?: boolean;
};

type StarterWord = Omit<VocabularyWordDto, "id" | "isLearned"> & { source: string };

const STARTER_WORDS: StarterWord[] = [
  { word:"Curious", partOfSpeech:"adjective", definition:"Wanting to learn or know more about something.", exampleSentence:"The curious child asked why the stars shine.", pronunciation:"KYUR-ee-us", usageTip:"Use it for someone who loves to ask questions.", synonyms:["inquisitive","eager"], category:"daily", difficultyLevel:1, emoji:"🔎", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Brave", partOfSpeech:"adjective", definition:"Ready to face something scary or difficult.", exampleSentence:"She was brave enough to try the new game.", pronunciation:"BRAYV", usageTip:"Brave people can feel afraid but still try.", synonyms:["courageous","bold"], category:"character", difficultyLevel:1, emoji:"🦁", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Create", partOfSpeech:"verb", definition:"To make something new.", exampleSentence:"We can create a poster for our science project.", pronunciation:"kree-AYT", usageTip:"Use create when you bring an idea to life.", synonyms:["make","build"], category:"daily", difficultyLevel:1, emoji:"🎨", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Discover", partOfSpeech:"verb", definition:"To find or learn something for the first time.", exampleSentence:"The class will discover how plants grow.", pronunciation:"dis-KUV-er", usageTip:"Discover often means learning something new.", synonyms:["find","learn"], category:"science", difficultyLevel:2, emoji:"🧭", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Explain", partOfSpeech:"verb", definition:"To make something clear or easy to understand.", exampleSentence:"Can you explain how you solved the problem?", pronunciation:"ik-SPLAYN", usageTip:"Use explain when giving reasons or steps.", synonyms:["describe","clarify"], category:"school", difficultyLevel:2, emoji:"💬", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Focus", partOfSpeech:"verb", definition:"To pay close attention to one thing.", exampleSentence:"I need to focus during the reading lesson.", pronunciation:"FOH-kus", usageTip:"Focus means blocking out distractions.", synonyms:["concentrate"], category:"school", difficultyLevel:1, emoji:"🎯", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Generous", partOfSpeech:"adjective", definition:"Happy to share or give to others.", exampleSentence:"He was generous and shared his pencils.", pronunciation:"JEN-uh-rus", usageTip:"A generous person gives time, help, or things.", synonyms:["kind","giving"], category:"character", difficultyLevel:2, emoji:"🤝", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Habit", partOfSpeech:"noun", definition:"Something you do regularly, often without thinking.", exampleSentence:"Reading every night is a good habit.", pronunciation:"HAB-it", usageTip:"Habits can be good or bad.", synonyms:["routine","practice"], category:"daily", difficultyLevel:2, emoji:"🔁", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Imagine", partOfSpeech:"verb", definition:"To form a picture or idea in your mind.", exampleSentence:"Imagine a city floating in the clouds.", pronunciation:"ih-MAJ-in", usageTip:"Use imagine for creative thinking.", synonyms:["picture","dream"], category:"daily", difficultyLevel:1, emoji:"💭", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Journey", partOfSpeech:"noun", definition:"A trip from one place to another.", exampleSentence:"The journey to school takes ten minutes.", pronunciation:"JUR-nee", usageTip:"Journey can also mean progress over time.", synonyms:["trip","travel"], category:"daily", difficultyLevel:1, emoji:"🧳", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Knowledge", partOfSpeech:"noun", definition:"Information and understanding you gain from learning.", exampleSentence:"Books help us build knowledge.", pronunciation:"NOL-ij", usageTip:"Knowledge is what you know and understand.", synonyms:["learning","understanding"], category:"school", difficultyLevel:2, emoji:"📚", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Listen", partOfSpeech:"verb", definition:"To pay attention to sounds or to what someone says.", exampleSentence:"Listen carefully to the instructions.", pronunciation:"LIS-uhn", usageTip:"Listening is different from just hearing.", synonyms:["hear","pay attention"], category:"school", difficultyLevel:1, emoji:"👂", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Measure", partOfSpeech:"verb", definition:"To find the size, amount, or length of something.", exampleSentence:"Use a ruler to measure the pencil.", pronunciation:"MEZH-er", usageTip:"We measure with units like centimeters or minutes.", synonyms:["calculate","check"], category:"math", difficultyLevel:2, emoji:"📏", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Notice", partOfSpeech:"verb", definition:"To see or become aware of something.", exampleSentence:"Did you notice the pattern in the numbers?", pronunciation:"NOH-tis", usageTip:"Notice means spotting something important.", synonyms:["observe","spot"], category:"daily", difficultyLevel:1, emoji:"👀", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Observe", partOfSpeech:"verb", definition:"To watch something carefully to learn about it.", exampleSentence:"Scientists observe insects to understand them.", pronunciation:"uhb-ZURV", usageTip:"Observe is careful watching.", synonyms:["watch","study"], category:"science", difficultyLevel:2, emoji:"🔬", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Practice", partOfSpeech:"verb", definition:"To do something again and again to get better.", exampleSentence:"Practice your spelling words every day.", pronunciation:"PRAK-tis", usageTip:"Practice helps your brain remember.", synonyms:["train","rehearse"], category:"school", difficultyLevel:1, emoji:"🏀", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Question", partOfSpeech:"noun", definition:"A sentence or phrase that asks for information.", exampleSentence:"She asked a question about the homework.", pronunciation:"KWES-chuhn", usageTip:"Good questions help you learn.", synonyms:["query","inquiry"], category:"school", difficultyLevel:1, emoji:"❓", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Respect", partOfSpeech:"noun", definition:"Kind and polite treatment toward someone or something.", exampleSentence:"We show respect when we listen to others.", pronunciation:"ri-SPEKT", usageTip:"Respect means valuing people and rules.", synonyms:["regard","honor"], category:"character", difficultyLevel:1, emoji:"🌟", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Solve", partOfSpeech:"verb", definition:"To find an answer to a problem.", exampleSentence:"Can you solve this math puzzle?", pronunciation:"SOLV", usageTip:"Use solve for puzzles, problems, and mysteries.", synonyms:["figure out","answer"], category:"math", difficultyLevel:1, emoji:"🧩", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Teamwork", partOfSpeech:"noun", definition:"Working together with others to reach a goal.", exampleSentence:"Teamwork helped the group finish the project.", pronunciation:"TEEM-wurk", usageTip:"Teamwork means everyone helps.", synonyms:["cooperation"], category:"character", difficultyLevel:2, emoji:"🤲", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Understand", partOfSpeech:"verb", definition:"To know what something means.", exampleSentence:"I understand the story now.", pronunciation:"un-der-STAND", usageTip:"If you understand, you can explain it.", synonyms:["grasp","comprehend"], category:"school", difficultyLevel:1, emoji:"✅", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Vocabulary", partOfSpeech:"noun", definition:"The words a person knows and uses.", exampleSentence:"Reading helps grow your vocabulary.", pronunciation:"voh-KAB-yuh-lair-ee", usageTip:"A bigger vocabulary helps you read and speak clearly.", synonyms:["word knowledge"], category:"school", difficultyLevel:2, emoji:"🗣️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Wonder", partOfSpeech:"verb", definition:"To want to know something; to feel curious.", exampleSentence:"I wonder how birds fly so high.", pronunciation:"WUN-der", usageTip:"Wonder is a great start to learning.", synonyms:["question","ponder"], category:"daily", difficultyLevel:1, emoji:"🌈", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Achieve", partOfSpeech:"verb", definition:"To succeed in reaching a goal.", exampleSentence:"You can achieve your goal with practice.", pronunciation:"uh-CHEEV", usageTip:"Achieve is often used with goals.", synonyms:["accomplish","reach"], category:"character", difficultyLevel:2, emoji:"🏆", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Confident", partOfSpeech:"adjective", definition:"Believing in yourself and your abilities.", exampleSentence:"He felt confident before the spelling test.", pronunciation:"KON-fih-dent", usageTip:"Confident does not mean perfect.", synonyms:["sure","self-assured"], category:"character", difficultyLevel:2, emoji:"💪", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Effort", partOfSpeech:"noun", definition:"Hard work put into doing something.", exampleSentence:"Her effort made the project better.", pronunciation:"EF-ert", usageTip:"Effort matters even when something is hard.", synonyms:["work","try"], category:"character", difficultyLevel:1, emoji:"🔥", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Patient", partOfSpeech:"adjective", definition:"Able to wait calmly without getting upset.", exampleSentence:"Be patient while the page loads.", pronunciation:"PAY-shent", usageTip:"Patient people can wait and keep trying.", synonyms:["calm","tolerant"], category:"character", difficultyLevel:2, emoji:"⏳", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Responsible", partOfSpeech:"adjective", definition:"Doing what you are supposed to do and caring about the result.", exampleSentence:"She is responsible for feeding the class fish.", pronunciation:"ri-SPON-suh-buhl", usageTip:"Responsible people can be trusted.", synonyms:["dependable"], category:"character", difficultyLevel:3, emoji:"📝", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Accurate", partOfSpeech:"adjective", definition:"Correct and without mistakes.", exampleSentence:"Make sure your answer is accurate.", pronunciation:"AK-yuh-ret", usageTip:"Accurate means exactly right.", synonyms:["correct","exact"], category:"school", difficultyLevel:3, emoji:"🎯", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Compare", partOfSpeech:"verb", definition:"To look at two or more things to see how they are alike or different.", exampleSentence:"Compare the two shapes and find what is the same.", pronunciation:"kuhm-PAIR", usageTip:"Compare can include similarities and differences.", synonyms:["contrast","examine"], category:"school", difficultyLevel:2, emoji:"⚖️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Describe", partOfSpeech:"verb", definition:"To tell what something is like using words.", exampleSentence:"Describe your favorite animal.", pronunciation:"dih-SKRYB", usageTip:"Use details like color, size, and feelings.", synonyms:["explain","tell"], category:"school", difficultyLevel:1, emoji:"🖊️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Evidence", partOfSpeech:"noun", definition:"Facts or clues that show something is true.", exampleSentence:"The story gives evidence that the character is kind.", pronunciation:"EV-ih-dens", usageTip:"Use evidence to support your answer.", synonyms:["proof","clue"], category:"school", difficultyLevel:3, emoji:"🕵️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Predict", partOfSpeech:"verb", definition:"To make a smart guess about what will happen.", exampleSentence:"Predict what will happen next in the story.", pronunciation:"prih-DIKT", usageTip:"Predictions use clues.", synonyms:["guess","forecast"], category:"school", difficultyLevel:2, emoji:"🔮", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Summarize", partOfSpeech:"verb", definition:"To tell the main points in a short way.", exampleSentence:"Summarize the chapter in two sentences.", pronunciation:"SUM-uh-ryze", usageTip:"A summary keeps only the important ideas.", synonyms:["recap"], category:"school", difficultyLevel:3, emoji:"🧾", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Ancient", partOfSpeech:"adjective", definition:"Very old; from a long time ago.", exampleSentence:"The ancient pyramids are thousands of years old.", pronunciation:"AYN-shent", usageTip:"Ancient is used for history.", synonyms:["old","historic"], category:"social", difficultyLevel:3, emoji:"🏺", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Community", partOfSpeech:"noun", definition:"A group of people who live, work, or learn together.", exampleSentence:"Our school is a caring community.", pronunciation:"kuh-MYOO-nih-tee", usageTip:"A community can be a neighborhood or a class.", synonyms:["group","society"], category:"social", difficultyLevel:2, emoji:"🏘️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Environment", partOfSpeech:"noun", definition:"Everything around us, including land, water, air, plants, and animals.", exampleSentence:"We should protect the environment.", pronunciation:"en-VY-run-ment", usageTip:"Environment can also mean a place where you learn or live.", synonyms:["surroundings","nature"], category:"science", difficultyLevel:3, emoji:"🌍", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Energy", partOfSpeech:"noun", definition:"The power to do work or make things move or change.", exampleSentence:"The sun gives energy to plants.", pronunciation:"EN-er-jee", usageTip:"Energy can be light, heat, or movement.", synonyms:["power"], category:"science", difficultyLevel:2, emoji:"⚡", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Experiment", partOfSpeech:"noun", definition:"A test done to learn something or see what happens.", exampleSentence:"We did an experiment to see which paper towel absorbs more water.", pronunciation:"ek-SPER-uh-ment", usageTip:"Experiments help answer science questions.", synonyms:["test","trial"], category:"science", difficultyLevel:3, emoji:"🧪", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Gravity", partOfSpeech:"noun", definition:"The force that pulls things toward Earth.", exampleSentence:"Gravity makes a ball fall when you drop it.", pronunciation:"GRAV-ih-tee", usageTip:"Gravity keeps us on the ground.", synonyms:["pull"], category:"science", difficultyLevel:3, emoji:"🍎", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Recycle", partOfSpeech:"verb", definition:"To turn used materials into something new instead of throwing them away.", exampleSentence:"We recycle plastic bottles at school.", pronunciation:"ree-SY-kuhl", usageTip:"Recycling helps reduce waste.", synonyms:["reuse"], category:"science", difficultyLevel:2, emoji:"♻️", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Fraction", partOfSpeech:"noun", definition:"A number that shows part of a whole.", exampleSentence:"One half is a fraction.", pronunciation:"FRAK-shuhn", usageTip:"Fractions have a numerator and denominator.", synonyms:["part"], category:"math", difficultyLevel:2, emoji:"➗", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Pattern", partOfSpeech:"noun", definition:"Something that repeats in a regular way.", exampleSentence:"Red, blue, red, blue is a pattern.", pronunciation:"PAT-ern", usageTip:"Patterns help us predict what comes next.", synonyms:["sequence"], category:"math", difficultyLevel:1, emoji:"🟦", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Estimate", partOfSpeech:"verb", definition:"To make a careful guess about a number or amount.", exampleSentence:"Estimate how many beans are in the jar.", pronunciation:"ES-tuh-mayt", usageTip:"An estimate is close, not exact.", synonyms:["approximate","guess"], category:"math", difficultyLevel:3, emoji:"🫙", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Solution", partOfSpeech:"noun", definition:"The answer to a problem.", exampleSentence:"We found a solution to the puzzle.", pronunciation:"suh-LOO-shuhn", usageTip:"In math and life, a solution fixes a problem.", synonyms:["answer","fix"], category:"math", difficultyLevel:2, emoji:"✅", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Increase", partOfSpeech:"verb", definition:"To become bigger or more.", exampleSentence:"The number of players will increase after lunch.", pronunciation:"in-KREES", usageTip:"Increase is the opposite of decrease.", synonyms:["grow","rise"], category:"math", difficultyLevel:2, emoji:"📈", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Decrease", partOfSpeech:"verb", definition:"To become smaller or less.", exampleSentence:"The noise will decrease when class starts.", pronunciation:"dee-KREES", usageTip:"Decrease is the opposite of increase.", synonyms:["drop","reduce"], category:"math", difficultyLevel:2, emoji:"📉", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Boundary", partOfSpeech:"noun", definition:"A line or limit that shows where something ends.", exampleSentence:"The fence marks the boundary of the field.", pronunciation:"BOWN-duh-ree", usageTip:"Boundaries can be physical or personal.", synonyms:["limit","edge"], category:"daily", difficultyLevel:4, emoji:"🚧", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Celebrate", partOfSpeech:"verb", definition:"To do something special for a happy event.", exampleSentence:"We celebrate birthdays with cake.", pronunciation:"SEL-uh-brayt", usageTip:"Celebrate means marking a special moment.", synonyms:["honor","enjoy"], category:"daily", difficultyLevel:1, emoji:"🎉", imageUrl:null, audioUrl:null, source:"starter" },
  { word:"Adapt", partOfSpeech:"verb", definition:"To change so you can fit a new situation.", exampleSentence:"Animals adapt to their environment.", pronunciation:"uh-DAPT", usageTip:"Adapt means adjusting to something new.", synonyms:["adjust","change"], category:"science", difficultyLevel:3, emoji:"🦎", imageUrl:null, audioUrl:null, source:"starter" },
];

function mapWord(row: typeof vocabularyWords.$inferSelect, learned = false): VocabularyWordDto {
  return {
    id: row.id,
    word: row.word,
    partOfSpeech: row.partOfSpeech,
    definition: row.definition,
    exampleSentence: row.exampleSentence,
    pronunciation: row.pronunciation,
    usageTip: row.usageTip,
    synonyms: Array.isArray(row.synonyms) ? row.synonyms.filter((v): v is string => typeof v === "string") : [],
    category: isMaintenanceCategory(row.category) ? null : row.category,
    difficultyLevel: row.difficultyLevel,
    emoji: row.emoji,
    imageUrl: row.imageUrl,
    audioUrl: row.audioUrl,
    isLearned: learned,
  };
}

export async function ensureVocabularySeeded(): Promise<void> {
  const [row] = await db.select({ id: vocabularyWords.id }).from(vocabularyWords).limit(1);
  if (row) return;
  for (const w of STARTER_WORDS) {
    await db.insert(vocabularyWords).values({
      word: w.word,
      normalizedWord: w.word.trim().toLowerCase(),
      partOfSpeech: w.partOfSpeech,
      definition: w.definition,
      exampleSentence: w.exampleSentence,
      pronunciation: w.pronunciation,
      usageTip: w.usageTip,
      synonyms: w.synonyms,
      category: w.category,
      difficultyLevel: w.difficultyLevel,
      emoji: w.emoji,
      imageUrl: w.imageUrl,
      audioUrl: w.audioUrl,
      source: w.source,
      isActive: true,
    }).onDuplicateKeyUpdate({ set: { definition: w.definition, exampleSentence: w.exampleSentence, pronunciation: w.pronunciation, usageTip: w.usageTip, synonyms: w.synonyms, category: w.category, difficultyLevel: w.difficultyLevel, emoji: w.emoji, source: w.source, isActive: true, updatedAt: new Date() } });
  }
}

/**
 * Wiktionary imports carry parser bookkeeping as categories ("English entries
 * with incorrect language header", "&lit not valid pagename", translation
 * trackers...). They are not topics a learner should browse. Matching them in
 * SQL over hundreds of thousands of rows costs tens of seconds, so the loader
 * classifies the (already grouped) category list in application code.
 */
const MAINTENANCE_CATEGORY =
  /\b(entries?|terms?|links?|pages?|articles?|translations?|transliterations?|etymons?|etymolog\w*|pagename|requests?|candidates?|lemmas?|lemmata|headwords?|inflections?|blends?|surnames?|given names?|coordinated pairs?|back-formations?|abbreviations?|acronyms?|initialisms?)\b/i;

function isMaintenanceCategory(category: string | null): boolean {
  if (!category) return true;
  return (
    MAINTENANCE_CATEGORY.test(category) ||
    /nonstandard scripts|script codes|not valid pagename|translation boxes/i.test(category) ||
    // Language-variety and place buckets are dictionary metadata, not topics.
    /^english\b/i.test(category) ||
    /\benglish$/i.test(category) ||
    /^places? in\b/i.test(category)
  );
}

export async function listVocabularyWords(input: {
  childId: string;
  q?: string;
  category?: string;
  letter?: string;
  limit?: number;
}): Promise<{ items: VocabularyWordDto[]; categories: string[]; total: number; learnedCount: number }> {
  await ensureVocabularySeeded();
  const limit = Math.min(Math.max(input.limit ?? 60, 1), 200);
  const conditions = [eq(vocabularyWords.isActive, true)];
  const q = input.q?.trim().toLowerCase();
  if (q) {
    conditions.push(or(like(vocabularyWords.normalizedWord, `%${q}%`), like(vocabularyWords.definition, `%${q}%`))!);
  }
  if (input.category?.trim()) conditions.push(eq(vocabularyWords.category, input.category.trim()));
  if (input.letter?.trim()) conditions.push(like(vocabularyWords.normalizedWord, `${input.letter.trim().toLowerCase()}%`));

  const where = and(...conditions);
  const [countRow] = await db.select({ value: sql<number>`count(*)` }).from(vocabularyWords).where(where);
  const rows = await db.select().from(vocabularyWords).where(where).orderBy(asc(vocabularyWords.normalizedWord), asc(vocabularyWords.id)).limit(limit);
  const learnedRows = await db
    .select({ wordId: vocabularyProgress.wordId })
    .from(vocabularyProgress)
    .where(eq(vocabularyProgress.childId, input.childId));
  const learnedSet = new Set(learnedRows.map((r) => r.wordId));
  // Most-used topics first: alphabetical order surfaced parser bookkeeping
  // instead of the subjects learners actually browse.
  const categoryRows = await db
    .select({ category: vocabularyWords.category })
    .from(vocabularyWords)
    .where(
      and(
        eq(vocabularyWords.isActive, true),
        sql`${vocabularyWords.category} is not null and trim(${vocabularyWords.category}) <> ''`,
      ),
    )
    .groupBy(vocabularyWords.category)
    .orderBy(desc(sql`count(*)`), asc(vocabularyWords.category))
    .limit(1000);
  return {
    items: rows.map((r) => mapWord(r, learnedSet.has(r.id))),
    categories: categoryRows
      .map((r) => r.category)
      .filter((c): c is string => !isMaintenanceCategory(c))
      .slice(0, 80),
    total: Number(countRow?.value ?? 0),
    learnedCount: learnedSet.size,
  };
}

function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash;
}

export async function getWordOfDay(): Promise<VocabularyWordDto | null> {
  await ensureVocabularySeeded();
  const key = dayKey();
  // Deterministic "random" start point without large OFFSET scans over 1.5M rows.
  const seed = hashString(key);
  const bucket = seed.toString(36).slice(0, 2).padStart(2, "0");
  const prefixes = [bucket, bucket.slice(0, 1), "a", "e", "i", "o", "s", "t"];

  for (const prefix of prefixes) {
    const rows = await db
      .select()
      .from(vocabularyWords)
      .where(and(
        eq(vocabularyWords.isActive, true),
        sql`${vocabularyWords.normalizedWord} >= ${prefix}`,
        sql`char_length(${vocabularyWords.normalizedWord}) between 3 and 18`,
      ))
      .orderBy(asc(vocabularyWords.normalizedWord), asc(vocabularyWords.id))
      .limit(25);
    if (rows.length > 0) {
      return mapWord(rows[seed % rows.length]!);
    }
  }

  const [fallback] = await db
    .select()
    .from(vocabularyWords)
    .where(eq(vocabularyWords.isActive, true))
    .orderBy(asc(vocabularyWords.normalizedWord), asc(vocabularyWords.id))
    .limit(1);
  return fallback ? mapWord(fallback) : null;
}

export async function ensureDailyWordNotification(childId: string): Promise<void> {
  const word = await getWordOfDay();
  if (!word) return;
  const contentId = `word-of-day:${dayKey()}`;
  const eventKey = `word-of-day:${childId}:${dayKey()}`;

  // Fast path: already delivered for this child/day.
  const existing = await db
    .select({ id: studentNotifications.id })
    .from(studentNotifications)
    .where(and(eq(studentNotifications.childId, childId), eq(studentNotifications.contentKind, "vocabulary"), eq(studentNotifications.contentId, contentId)))
    .limit(1);
  if (existing[0]) return;

  // Atomic claim prevents duplicate sends when dashboard/vocabulary load together.
  try {
    await db.insert(notificationEvents).values({
      eventKey: eventKey.slice(0, 160),
      kind: "vocabulary",
      parentCount: 0,
      childCount: 1,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) return;
    console.error("[vocabulary] word-of-day idempotency log failed", error);
    // Continue without claim; missing the daily word is worse than a rare duplicate.
  }

  // Re-check after claim (covers races around the fast path).
  const existingAfterClaim = await db
    .select({ id: studentNotifications.id })
    .from(studentNotifications)
    .where(and(eq(studentNotifications.childId, childId), eq(studentNotifications.contentKind, "vocabulary"), eq(studentNotifications.contentId, contentId)))
    .limit(1);
  if (existingAfterClaim[0]) return;

  const title = `Word of the day: ${word.word}`;
  const body = `${word.emoji ? `${word.emoji} ` : ""}${word.definition}${word.exampleSentence ? ` Example: ${word.exampleSentence}` : ""}`;
  const notificationId = randomUUID();
  await db.insert(studentNotifications).values({
    id: notificationId,
    childId,
    type: "word_of_day",
    title: title.slice(0, 150),
    body: body.slice(0, 500),
    contentKind: "vocabulary",
    contentId,
  });

  try {
    await sendPushToChild(childId, {
      title,
      body: `${word.definition}`.slice(0, 180),
      url: `/student/notifications?nid=${encodeURIComponent(notificationId)}`,
      tag: `word-of-day-${dayKey()}`,
      eventType: "word_of_day",
    });
  } catch (error) {
    console.error("[vocabulary] word-of-day push failed", error);
  }
}

export async function markVocabularyLearned(childId: string, wordId: string): Promise<void> {
  await ensureVocabularySeeded();
  const [word] = await db.select({ id: vocabularyWords.id }).from(vocabularyWords).where(eq(vocabularyWords.id, wordId)).limit(1);
  if (!word) return;
  await db.insert(vocabularyProgress).values({ childId, wordId, status: "learned", learnedAt: new Date() })
    .onDuplicateKeyUpdate({ set: { status: "learned", learnedAt: new Date(), updatedAt: new Date() } });
}
