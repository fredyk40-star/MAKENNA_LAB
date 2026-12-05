export type GamificationSubject = {
  id: string;
  code: string;
  name: string;
};

export type GamificationAgeGroup = {
  code: string;
  name: string;
  minAge: number;
  maxAge: number;
};

const SUBJECT_KEYS: Record<string, string> = {
  mathematics: "math",
  "science-stem": "sci",
  "language-literacy": "lang",
  "creative-arts": "art",
  "music-rhythm": "music",
  "social-studies": "social",
};

const AGE_KEYS: Record<string, string> = {
  little_explorers: "little",
  young_discoverers: "young",
  future_innovators: "future",
};

const MILESTONES = [
  { badge: 1, achievement: 2 },
  { badge: 5, achievement: 8 },
  { badge: 12, achievement: 18 },
  { badge: 25, achievement: 35 },
  { badge: 50, achievement: 65 },
] as const;

const METRICS = [
  {
    key: "lessons",
    criteriaType: "lesson_count",
    noun: "lesson",
    iconName: "BookOpen",
  },
  {
    key: "quizzes",
    criteriaType: "quiz_count",
    noun: "quiz",
    iconName: "Target",
  },
  {
    key: "perfect",
    criteriaType: "perfect_score",
    noun: "perfect assessment",
    iconName: "Trophy",
  },
] as const;

const CORE_REWARD_RULES = [
  {
    code: "lesson_complete",
    actionKey: "lesson_complete",
    description: "Default XP for completing a lesson; lesson-specific XP takes precedence.",
    xpAmount: 15,
    starsAmount: 0,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "quiz_pass",
    actionKey: "quiz_pass",
    description: "Default XP for passing a quiz; quiz-specific XP takes precedence.",
    xpAmount: 20,
    starsAmount: 0,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "game_session",
    actionKey: "game_session",
    description: "Default XP for completing a qualifying game session.",
    xpAmount: 10,
    starsAmount: 0,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "game_perfect",
    actionKey: "game_perfect",
    description: "One star for a perfect game session.",
    xpAmount: 0,
    starsAmount: 1,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "daily_challenge",
    actionKey: "daily_challenge",
    description: "Default reward for completing an age-matched daily challenge.",
    xpAmount: 15,
    starsAmount: 1,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "badge",
    actionKey: "badge",
    description: "Default reward when a server-verified badge is unlocked.",
    xpAmount: 5,
    starsAmount: 0,
    maxPerDay: 0,
    isActive: true,
  },
  {
    code: "achievement",
    actionKey: "achievement",
    description: "Default reward when a server-verified achievement is unlocked.",
    xpAmount: 4,
    starsAmount: 0,
    maxPerDay: 0,
    isActive: true,
  },
] as const;

export type GeneratedAchievement = {
  code: string;
  title: string;
  description: string;
  iconName: string;
  criteria: Record<string, string | number>;
  rewardXp: number;
  rewardStars: number;
  minAge: number;
  maxAge: number;
  displayOrder: number;
  isActive: true;
};

export type GeneratedBadge = {
  code: string;
  title: string;
  description: string;
  iconName: string;
  criteria: Record<string, string | number>;
  rewardXp: number;
  rewardStars: number;
  minAge: number;
  maxAge: number;
  displayOrder: number;
  isActive: true;
};

export function buildGamificationCatalog(
  subjects: GamificationSubject[],
  ageGroups: GamificationAgeGroup[],
) {
  const generatedAchievements: GeneratedAchievement[] = [];
  const generatedBadges: GeneratedBadge[] = [];

  for (const subject of subjects) {
    const subjectKey = SUBJECT_KEYS[subject.code];
    if (!subjectKey) continue;

    for (const ageGroup of ageGroups) {
      const ageKey = AGE_KEYS[ageGroup.code];
      if (!ageKey) continue;

      for (const metric of METRICS) {
        for (const [milestoneIndex, milestone] of MILESTONES.entries()) {
          const criteria = (threshold: number) => ({
            type: metric.criteriaType,
            threshold,
            subjectId: subject.id,
            subjectName: subject.name,
          });
          const ageLabel = ageGroup.name;
          const badgeCode = `badge-${subjectKey}-${ageKey}-${metric.key}-${milestone.badge}`;
          const achievementCode = `ach-${subjectKey}-${ageKey}-${metric.key}-${milestone.achievement}`;
          generatedBadges.push({
            code: badgeCode,
            title: `${subject.name} ${metric.noun} badge · ${milestone.badge}`,
            description: `${ageLabel}: complete ${milestone.badge} ${subject.name} ${metric.noun}${milestone.badge === 1 ? "" : "s"}.`,
            iconName: metric.iconName,
            criteria: criteria(milestone.badge),
            rewardXp: [5, 8, 12, 18, 25][milestoneIndex]!,
            rewardStars: [0, 0, 1, 1, 2][milestoneIndex]!,
            minAge: ageGroup.minAge,
            maxAge: ageGroup.maxAge,
            displayOrder: 100 + generatedBadges.length,
            isActive: true,
          });
          generatedAchievements.push({
            code: achievementCode,
            title: `${subject.name} ${metric.noun} achievement · ${milestone.achievement}`,
            description: `${ageLabel}: complete ${milestone.achievement} ${subject.name} ${metric.noun}s.`,
            iconName: metric.iconName,
            criteria: criteria(milestone.achievement),
            rewardXp: [4, 6, 10, 16, 24][milestoneIndex]!,
            rewardStars: 0,
            minAge: ageGroup.minAge,
            maxAge: ageGroup.maxAge,
            displayOrder: 100 + generatedAchievements.length,
            isActive: true,
          });
        }
      }
    }
  }

  return {
    achievements: generatedAchievements,
    badges: generatedBadges,
    rewardRules: CORE_REWARD_RULES,
  };
}

export const SUPPORTED_REWARD_ACTION_KEYS = CORE_REWARD_RULES.map((rule) => rule.actionKey);
