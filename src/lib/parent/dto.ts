import type { AgeGroup } from "@/lib/parent/age";
import type { NotificationAttachment } from "@/lib/notifications/attachments";

/**
 * Parent-portal DTOs. PIN hashes, password hashes and token hashes are never
 * selected by portal queries and can never appear in these objects.
 */
export type ChildDto = {
  id: string;
  firstName: string;
  lastName: string | null;
  dateOfBirth: string;
  ageYears: number;
  ageGroup: AgeGroup;
  schoolClass: string;
  classId: string | null;
  language: string;
  leaderboardOptIn: boolean;
  learningInterests: string[];
  avatarId: string;
  status: "active" | "paused";
  username: string;
  aiTutorEnabled: boolean;
  lessonsEnabled: boolean;
  quizzesEnabled: boolean;
  gamesEnabled: boolean;
  pinUpdatedAt: string | null;
  consentStatus: "none" | "pending" | "granted" | "revoked";
  consentVersion: string | null;
  consentGrantedAt: string | null;
  createdAt: string;
};

export type ChildSummary = Pick<
  ChildDto,
  "id" | "firstName" | "lastName" | "ageYears" | "ageGroup" | "schoolClass" | "avatarId" | "status" | "username"
> & {
  lessonsCompleted: number;
  averageQuizScore: number | null;
  achievements: number;
};

export type RecentLesson = {
  id: string;
  title: string;
  childName: string;
  completedAt: string;
  progressPercent: number;
};

export type QuizPerformance = {
  childName: string;
  quizTitle: string;
  score: number;
  completedAt: string;
};

export type AchievementItem = {
  id: string;
  title: string;
  childName: string;
  unlockedAt: string;
};

export type ActivityPoint = {
  date: string;
  xp: number;
};

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  senderName: string | null;
  attachments: NotificationAttachment[] | null;
  actionLabel: string | null;
  actionUrl: string | null;
  read: boolean;
  createdAt: string;
};

export type DashboardData = {
  summary: {
    childCount: number;
    activeChildren: number;
    lessonsCompleted: number;
    averageQuizScore: number | null;
    achievements: number;
    unreadNotifications: number;
    kgPhonicsProgress: KgPhonicsProgressSummary;
  };
  children: ChildSummary[];
  recentLessons: RecentLesson[];
  quizPerformance: QuizPerformance[];
  achievements: AchievementItem[];
  activity: ActivityPoint[];
  notifications: NotificationItem[];
};

/** Per-child KG phonics sound‑group progress summary. */
export type KgPhonicsProgressSummary = {
  childId: string;
  childName: string;
  completedSoundGroups: string[]; // e.g. "long_vowel", "consonant_cluster", "blending_digraph"
  totalSoundGroups: number;
  progressPercent: number;
};

export type ProgressRow = {
  childId: string;
  childName: string;
  avatarId: string;
  lessonTitle: string;
  status: string;
  progressPercent: number;
  updatedAt: string | null;
};

export type ReportRow = {
  childId: string;
  childName: string;
  avatarId: string;
  quizTitle: string;
  score: number;
  status: string;
  completedAt: string | null;
  achievements: number;
  xpTotal: number;
};

export type ParentLearningInsight = {
  childId: string;
  childName: string;
  avatarId: string;
  level: number;
  xpTotal: number;
  stars: number;
  currentStreak: number;
  longestStreak: number;
  badges: Array<{ title: string; unlockedAt: string }>;
  certificates: Array<{ code: string; title: string; issuedAt: string }>;
  quizResults: Array<{
    attemptId: string;
    quizTitle: string;
    topic: string | null;
    mode: string;
    score: number;
    correctAnswers: number;
    totalQuestions: number;
    passed: boolean;
    timedOut: boolean;
    completedAt: string | null;
    recommendations: string[];
  }>;
};
