import type { CertificateDesign } from "@/lib/certificates/design";
import type { AgeGroup } from "@/lib/parent/age";
import type { NotificationAttachment } from "@/lib/notifications/attachments";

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
  classId: string | null;
  educationLevelId: string | null;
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
  newContentCount: number;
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
  isNew: boolean;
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
    options: string[];
    exerciseType: "single" | "multi" | "order";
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
  unassignedExercises: Array<{ id: string; position: number; prompt: string; options: string[]; exerciseType: "single" | "multi" | "order" }>;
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
  isNew: boolean;
};

export type QuizQuestionDto = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  questionType: string;
  marks: number;
  options: Array<{ id: string; content: string }>;
  matches?: Array<{ promptText: string; choices: string[] }>;
};

export type QuizAttemptQuestionDto = QuizQuestionDto & {
  answerable: boolean;
};

export type QuizAttemptDto = {
  attemptId: string;
  quizId: string;
  title: string;
  mode: string;
  topic: string | null;
  timeLimitSeconds: number | null;
  questionOrder: string[];
  questions: QuizAttemptQuestionDto[];
  startedAt: string;
  expiresAt: string | null;
};

export type QuestionResultDto = {
  questionId: string;
  position: number;
  prompt: string;
  questionType: string;
  isCorrect: boolean;
  marksAwarded: number;
  marksAvailable: number;
  explanation: string | null;
  correctAnswer: string;
  revision: string;
};

export type QuizDetailDto = QuizListItem & {
  timeLimitSeconds: number | null;
  xpReward: number;
  assessmentMode?: string;
  topic?: string | null;
  /** True when an unexpired attempt is still running and will be resumed. */
  hasActiveAttempt?: boolean;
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

export type StudentGamesCatalog = {
  items: GameItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  types: string[];
  query: string;
  type: string;
  curatedOnly: boolean;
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
  criteria: Record<string, unknown> | null;
  rewardXp: number;
  rewardStars: number;
  unlockedAt: string | null;
};

export type CertificateItem = {
  id: string;
  code: string;
  title: string;
  issuedAt: string;
};

/** Issued certificate plus the printable design and learner name. */
export type StudentCertificateView = CertificateItem & {
  recipient: string;
  design: CertificateDesign;
};

export type CertificateOpportunityDto = {
  templateId: string;
  code: string;
  title: string;
  description: string | null;
  howToEarn: string;
  progressLabel: string;
  progressPercent: number;
  earned: boolean;
  earnedCertificateId: string | null;
  earnedAt: string | null;
  certificateCode: string | null;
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
    currentStreak: number;
    longestStreak: number;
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
};

export type AiTutorConfigDto = {
  hourlyMessageLimit: number;
  dailyMessageLimit: number;
  dailyTokenLimit: number;
  maxHistoryMessages: number;
  retentionDays: number;
  maxConversationMessages: number;
};

export type StudentProfileData = {
  identity: StudentIdentity;
  consent: { version: string; status: string; grantedAt: string | null };
  level: {
    level: number;
    xpTotal: number;
    xpToNext: number;
    stars: number;
    currentStreak: number;
    longestStreak: number;
  };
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
  starsAwarded?: number;
  timedOut?: boolean;
  duplicate?: boolean;
  details?: QuestionResultDto[];
  recommendations?: string[];
  badges?: Array<{ code: string; title: string }>;
  mode?: string;
};

export type GameSessionItem = {
  itemId: string;
  prompt: string;
  choices?: string[];
  image?: string;
  /** Short reading passage shown above a comprehension question. */
  passage?: string;
  /** Valid bucket labels for sorting games. */
  buckets?: string[];
  /** When true, array answers are graded position by position. */
  ordered?: boolean;
};

export type GameSessionDto = {
  sessionId: string;
  gameId: string;
  code: string;
  title: string;
  engine: string;
  ageBand: "5-7" | "8-11" | "12-15";
  timeLimitSeconds: number;
  items: GameSessionItem[];
  startedAt: string;
};

export type GameResultDto = {
  sessionId: string;
  gameId: string;
  score: number;
  correctCount: number;
  totalCount: number;
  xpAwarded: number;
  starsAwarded: number;
  duplicate: boolean;
  details: Array<{ itemId: string; prompt: string; isCorrect: boolean; correctAnswer: string; explanation: string }>;
};

export type RewardDashboardDto = {
  level: number;
  xpTotal: number;
  xpToNext: number;
  stars: number;
  currentStreak: number;
  longestStreak: number;
  badges: Array<{ code: string; title: string; description: string | null; iconName: string | null; unlockedAt: string | null; criteria: unknown; rewardXp: number; rewardStars: number }>;
  transactions: Array<{ id: string; amount: number; reason: string; referenceType: string | null; referenceId: string | null; balanceAfter: number; createdAt: string }>;
  ledger: { valid: boolean; checked: number };
};

export type LessonCompletionResult = {
  lessonId: string;
  status: string;
  progressPercent: number;
  xpAwarded: number;
  achievementUnlocked: boolean;
  completed: boolean;
  xpEligible: boolean;
  exerciseFeedback: Array<{
    exerciseId: string;
    state: "missing" | "correct" | "incorrect" | "ungraded";
  }>;
};

export type StudentNotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  senderName?: string | null;
  attachments?: NotificationAttachment[] | null;
  actionLabel?: string | null;
  actionUrl?: string | null;
  read: boolean;
  subjectId?: string | null;
  contentId?: string | null;
  contentKind?: string | null;
  createdAt: string;
};
export type GameScoreResult = {
  gameId: string;
  score: number;
  xpAwarded: number;
  achievementUnlocked: boolean;
};
