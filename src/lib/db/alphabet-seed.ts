import { and, eq, isNull } from "drizzle-orm";

import { db } from "./index";
import { curriculumSubjects, subjects } from "./schema";
import { letterExamples, letters } from "./schema/alphabet";

type AlphabetSeed = {
  uppercase: string;
  lowercase: string;
  name: string;
  ipa: string;
  examples: string[];
};

const ALPHABET_SEED: AlphabetSeed[] = [
  { uppercase: "A", lowercase: "a", name: "A", ipa: "/eɪ/", examples: ["Apple", "Ant"] },
  { uppercase: "B", lowercase: "b", name: "B", ipa: "/biː/", examples: ["Ball", "Bear"] },
  { uppercase: "C", lowercase: "c", name: "C", ipa: "/siː/", examples: ["Cat", "Car"] },
  { uppercase: "D", lowercase: "d", name: "D", ipa: "/diː/", examples: ["Dog", "Duck"] },
  { uppercase: "E", lowercase: "e", name: "E", ipa: "/iː/", examples: ["Egg", "Elephant"] },
  { uppercase: "F", lowercase: "f", name: "F", ipa: "/ɛf/", examples: ["Fish", "Frog"] },
  { uppercase: "G", lowercase: "g", name: "G", ipa: "/dʒiː/", examples: ["Goat", "Grapes"] },
  { uppercase: "H", lowercase: "h", name: "H", ipa: "/eɪtʃ/", examples: ["Hat", "House"] },
  { uppercase: "I", lowercase: "i", name: "I", ipa: "/aɪ/", examples: ["Igloo", "Insect"] },
  { uppercase: "J", lowercase: "j", name: "J", ipa: "/dʒeɪ/", examples: ["Jam", "Jug"] },
  { uppercase: "K", lowercase: "k", name: "K", ipa: "/keɪ/", examples: ["Kite", "Key"] },
  { uppercase: "L", lowercase: "l", name: "L", ipa: "/ɛl/", examples: ["Lion", "Leaf"] },
  { uppercase: "M", lowercase: "m", name: "M", ipa: "/ɛm/", examples: ["Moon", "Mango"] },
  { uppercase: "N", lowercase: "n", name: "N", ipa: "/ɛn/", examples: ["Nest", "Net"] },
  { uppercase: "O", lowercase: "o", name: "O", ipa: "/oʊ/", examples: ["Orange", "Owl"] },
  { uppercase: "P", lowercase: "p", name: "P", ipa: "/piː/", examples: ["Pen", "Pig"] },
  { uppercase: "Q", lowercase: "q", name: "Q", ipa: "/kjuː/", examples: ["Queen", "Quilt"] },
  { uppercase: "R", lowercase: "r", name: "R", ipa: "/ɑːr/", examples: ["Rabbit", "Rain"] },
  { uppercase: "S", lowercase: "s", name: "S", ipa: "/ɛs/", examples: ["Sun", "Sock"] },
  { uppercase: "T", lowercase: "t", name: "T", ipa: "/tiː/", examples: ["Tree", "Train"] },
  { uppercase: "U", lowercase: "u", name: "U", ipa: "/juː/", examples: ["Umbrella", "Unicorn"] },
  { uppercase: "V", lowercase: "v", name: "V", ipa: "/viː/", examples: ["Van", "Violin"] },
  { uppercase: "W", lowercase: "w", name: "W", ipa: "/ˈdʌbəl.juː/", examples: ["Water", "Watch"] },
  { uppercase: "X", lowercase: "x", name: "X", ipa: "/ɛks/", examples: ["Xylophone", "X-ray"] },
  { uppercase: "Y", lowercase: "y", name: "Y", ipa: "/waɪ/", examples: ["Yak", "Yarn"] },
  { uppercase: "Z", lowercase: "z", name: "Z", ipa: "/ziː/", examples: ["Zebra", "Zip"] },
];

export type AlphabetSeedResult = {
  lettersCreated: number;
  examplesCreated: number;
};

/**
 * Seeds the 26 letters and two example words for each letter.
 *
 * Existing letters and examples are left untouched so edits made in the
 * developer content manager are never overwritten by a later seed run.
 */
export async function seedAlphabetContent(): Promise<AlphabetSeedResult> {
  let lettersCreated = 0;
  let examplesCreated = 0;

  // Best-effort curriculum linkage for alphabet literacy content.
  const [languageLiteracy] = await db
    .select({ id: curriculumSubjects.id })
    .from(curriculumSubjects)
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .where(eq(subjects.code, "language-literacy"))
    .limit(1);
  const curriculumSubjectId = languageLiteracy?.id ?? null;

  for (const [index, seed] of ALPHABET_SEED.entries()) {
    const [existing] = await db
      .select({ id: letters.id, curriculumSubjectId: letters.curriculumSubjectId })
      .from(letters)
      .where(and(eq(letters.uppercase, seed.uppercase), eq(letters.lowercase, seed.lowercase)))
      .limit(1);

    let letterId = existing?.id;
    if (!letterId) {
      const [created] = await db
        .insert(letters)
        .values({
          curriculumSubjectId,
          uppercase: seed.uppercase,
          lowercase: seed.lowercase,
          name: seed.name,
          ipa: seed.ipa,
          sortOrder: index + 1,
        })
        .$returningId();
      letterId = created.id;
      lettersCreated++;
    } else if (curriculumSubjectId && !existing.curriculumSubjectId) {
      await db
        .update(letters)
        .set({ curriculumSubjectId })
        .where(and(eq(letters.id, letterId), isNull(letters.curriculumSubjectId)));
    }

    for (const word of seed.examples) {
      const [existingExample] = await db
        .select({ id: letterExamples.id })
        .from(letterExamples)
        .where(and(eq(letterExamples.letterId, letterId), eq(letterExamples.word, word)))
        .limit(1);
      if (existingExample) continue;

      await db.insert(letterExamples).values({ letterId, word });
      examplesCreated++;
    }
  }

  return { lettersCreated, examplesCreated };
}
