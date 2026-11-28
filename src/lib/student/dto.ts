import type { AgeGroup } from "@/lib/parent/age";

/**
 * Student-portal DTOs. Queries never select PIN hashes, password hashes or
 * session token hashes, so they cannot be returned by pages or APIs.
 */

export type StudentPermissions = {
  lessonsEnabled: boolean;
  quizzesEnabled: boolean;
  gamesEnabled: boolean;
  aiTutorEnabled: boolean;
};

export type StudentIdentity = {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string;
  ageYears: number;
  ageGroup: AgeGroup;
  avatarId: string;
  schoolClass: string;
  learningInterests: string[];
  consentVersion: string;
  permissions: StudentPermissions;
  eligibility: { minAge: number; maxAge: number };
};

export type SubjectListItem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  iconName: string | null;
  color: string | null;
  lessonCount: number;
  completedLessons: number;
  progressPercent: number;
};

export type LessonListItem = {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  description: string | null;
  difficulty: number;
  estimatedMinutes: number;
  xpReward: number;
  status: string;
  progressPercent: number;
};

export type LessonSectionDto = {
  id: string;
  position: number;
  title: string;
  content: string | null;
  examples: string[];
  resources: Array<{ id: string; type: string; title: string | null; url: string }>;
  exercises: Array<{
    id: string;
    position: number;
    prompt: string;
    expectedAnswer: string | null;
  }>;
};

export type LessonDetailDto = LessonListItem & {
  objectives: Array<{
    id: string;
    description: string;
    curriculumIndicatorId: string | null;
    learningObjectiveId: string | null;
  }>;
  curriculum: Array<{
    id: string;
    curriculumId: string;
    curriculumSubjectId: string;
    strandId: string | null;
    subStrandId: string | null;
    contentStandardId: string | null;
    curriculumIndicatorId: string | null;
    learningObjectiveId: string | null;
    sourceReference: string | null;
  }>;
  sections: LessonSectionDto[];
};

export type QuizListItem = {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  description: string | null;
  difficulty: number;
  questionCount: number;
  passingScore: number;
  bestScore: number | null;
  attempts: number;
};

export type QuizQuestionDto = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  questionType: string;
  marks: number;
  options: Array<{ id: string; content: string }>;
};

export type QuizDetailDto = QuizListItem & {
  timeLimitSeconds: number | null;
  xpReward: number;
  questions: QuizQuestionDto[];
};

export type GameItem = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  gameType: string;
  rewardXp: number;
  bestScore: number | null;
  plays: number;
};

export type DailyChallenge = {
  id: string;
  title: string;
  description: string;
  type: string;
  targetValue: number;
  progress: number;
  completed: boolean;
  rewardXp: number;
  rewardStars: number;
};

export type Recommendation = {
  type: "lesson" | "quiz" | "game";
  id: string;
  title: string;
  subjectName: string | null;
  reason: string;
};

export type AchievementItem = {
  id: string;
  title: string;
  description: string | null;
  iconName: string | null;
  unlockedAt: string | null;
};

export type CertificateItem = {
  id: string;
  code: string;
  title: string;
  issuedAt: string;
};

export type TutorSourceDto = {
  id: string;
  lessonId: string;
  lessonTitle: string;
  subjectName: string;
  title: string;
  snippet: string;
  imageAvailable: boolean;
};

export type AiMessageDto = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  safetyStatus?: string;
  intent?: string | null;
  sources?: TutorSourceDto[];
};

export type AiConversationDto = {
  id: string;
  createdAt: string;
  expiresAt?: string | null;
  messages: AiMessageDto[];
};

export type StudentDashboardData = {
  identity: StudentIdentity;
  stats: {
    xpTotal: number;
    xpToNext: number;
    level: number;
    stars: number;
    lessonsCompleted: number;
    averageQuizScore: number | null;
    achievements: number;
    certificates: number;
  };
  continueLearning: LessonListItem[];
  dailyChallenges: DailyChallenge[];
  recommendations: Recommendation[];
  achievements: AchievementItem[];
  subjects: SubjectListItem[];
  activity: Array<{ date: string; xp: number }>;
};

export type TutorQuickAction = {
  id: string;
  label: string;
  prompt: string;
};

export type StudentAiTutorData = {
  identity: StudentIdentity;
  available: boolean;
  modelName: string | null;
  conversation: AiConversationDto | null;
  tutorName: "Makenna AI";
  ageBand: "5-7" | "8-11" | "12-15";
  quickActions: TutorQuickAction[];
  retentionDays: number;
  moderationEnabled: boolean;
};

export type AiTutorConfigDto = {
  hourlyMessageLimit: number;
  dailyMessageLimit: number;
  dailyTokenLimit: number;
  maxHistoryMessages: number;
  retentionDays: number;
  maxConversationMessages: number;
  moderationEnabled: boolean;
};

export type StudentProfileData = {
  identity: StudentIdentity;
  consent: { version: string; status: string; grantedAt: string | null };
  level: { level: number; xpTotal: number; xpToNext: number; stars: number };
  parentName: string | null;
};

export type StudentSubjectPageData = {
  subject: SubjectListItem;
  lessons: LessonListItem[];
  quizzes: QuizListItem[];
};

export type QuizResult = {
  attemptId: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  passed: boolean;
  xpAwarded: number;
  certificate: CertificateItem | null;
};

export type LessonCompletionResult = {
  lessonId: string;
  status: string;
  progressPercent: number;
  xpAwarded: number;
  achievementUnlocked: boolean;
};

export type GameScoreResult = {
  gameId: string;
  score: number;
  xpAwarded: number;
  achievementUnlocked: boolean;
};
