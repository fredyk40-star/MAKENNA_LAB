export const DAILY_LEARNING_CATALOG_TARGET = 100_000;
export const DAILY_MISSION_ACTIVITY_KEY = "number-practice-counting" as const;
export const DAILY_LEARNING_CACHE_KEY = "makenna:daily-learning-assignment";

export const DAILY_LEARNING_WORLDS = [
  "abc_world",
  "number_world",
  "read_along",
  "story_library",
  "ghana_language",
  "phonics",
  "our_world_science",
] as const;

export type DailyLearningWorld = (typeof DAILY_LEARNING_WORLDS)[number];

export type StarterDailyLearningActivity = {
  code: string;
  world: DailyLearningWorld;
  title: string;
  description: string;
  href: string;
};

export const STARTER_DAILY_LEARNING_ACTIVITIES: StarterDailyLearningActivity[] = [
  {
    code: "starter-abc-letter-practice",
    world: "abc_world",
    title: "Explore a letter",
    description: "Choose a letter and practise its name, shape and sound.",
    href: "/child/abc-learning/learn-letters",
  },
  {
    code: "starter-number-counting",
    world: "number_world",
    title: "Practise number skills",
    description: "Try a short counting or number practice activity.",
    href: "/child/123-numbers/practice?mission=1",
  },
  {
    code: "starter-read-along",
    world: "read_along",
    title: "Read a sentence aloud",
    description: "Follow a sentence and practise reading it clearly.",
    href: "/child/abc-learning/read-along",
  },
  {
    code: "starter-story-library",
    world: "story_library",
    title: "Read a story",
    description: "Choose a story, listen, and try its comprehension questions.",
    href: "/child/abc-learning/stories",
  },
  {
    code: "starter-ghana-language",
    world: "ghana_language",
    title: "Practise a Ghanaian language",
    description: "Explore a greeting or useful word from home.",
    href: "/child/culture",
  },
  {
    code: "starter-phonics-sounds",
    world: "phonics",
    title: "Listen for a sound",
    description: "Practise a letter sound and connect it to a word.",
    href: "/child/abc-learning/phonics",
  },
  {
    code: "starter-our-world-science",
    world: "our_world_science",
    title: "Explore our world",
    description: "Investigate a science question about plants, animals or weather.",
    href: "/child/discovery",
  },
];

export function isDailyLearningWorld(value: string): value is DailyLearningWorld {
  return DAILY_LEARNING_WORLDS.includes(value as DailyLearningWorld);
}

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getCurrentStreakForToday(
  streak: { currentStreak: number; lastActivityDate: string | null } | undefined,
  today = getUtcDateKey(),
): number {
  if (!streak) return 0;

  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = getUtcDateKey(yesterday);

  return streak.lastActivityDate === today || streak.lastActivityDate === yesterdayKey
    ? streak.currentStreak
    : 0;
}

export function isDailyMissionComplete(
  lastActivityAt: Date | null | undefined,
  today = getUtcDateKey(),
): boolean {
  return lastActivityAt !== null
    && lastActivityAt !== undefined
    && getUtcDateKey(lastActivityAt) === today;
}
