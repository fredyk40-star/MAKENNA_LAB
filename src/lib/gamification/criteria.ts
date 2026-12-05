export type RewardCriteria = {
  type?: string;
  threshold?: number;
  subjectId?: string;
  subjectName?: string;
};

export type RewardActivitySnapshot = {
  lessonCount: number;
  lessonCountBySubject: Map<string, number>;
  quizCount: number;
  quizCountBySubject: Map<string, number>;
  perfectScoreCount: number;
  perfectScoreCountBySubject: Map<string, number>;
  gameCount: number;
  streak: number;
  xpTotal: number;
};

export function parseRewardCriteria(value: unknown): RewardCriteria {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  return {
    type: typeof raw.type === "string" ? raw.type : undefined,
    threshold: typeof raw.threshold === "number"
      ? raw.threshold
      : typeof raw.value === "number"
        ? raw.value
        : undefined,
    subjectId: typeof raw.subjectId === "string" ? raw.subjectId : undefined,
    subjectName: typeof raw.subjectName === "string" ? raw.subjectName : undefined,
  };
}

export function rewardCriteriaMet(
  criteria: RewardCriteria,
  activity: RewardActivitySnapshot,
): boolean {
  const threshold = criteria.threshold ?? 1;
  const subjectValue = (all: number, bySubject: Map<string, number>) =>
    criteria.subjectId ? bySubject.get(criteria.subjectId) ?? 0 : all;

  switch (criteria.type) {
    case "lesson_count":
      return subjectValue(activity.lessonCount, activity.lessonCountBySubject) >= threshold;
    case "quiz_count":
      return subjectValue(activity.quizCount, activity.quizCountBySubject) >= threshold;
    case "game_count":
      return activity.gameCount >= threshold;
    case "streak":
      return activity.streak >= threshold;
    case "xp_total":
      return activity.xpTotal >= threshold;
    case "perfect_score":
      return subjectValue(activity.perfectScoreCount, activity.perfectScoreCountBySubject) >= threshold;
    default:
      return false;
  }
}
