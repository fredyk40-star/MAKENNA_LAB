import type { PublicUser } from "@/lib/auth/dto";

/** Server-to-client boundaries for the developer portal. No hashes or secrets. */
export type DeveloperUser = PublicUser & {
  permissions: string[];
};

export type DeveloperContext = {
  user: DeveloperUser;
  ipAddress?: string;
  userAgent?: string;
};

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ListResult<T> = {
  items: T[];
  pagination: Pagination;
};

/** Quiz metadata shown by the developer question editor. */
export type DeveloperQuizSummary = {
  id: string;
  code: string;
  title: string;
  curriculumSubjectId: string;
  isPublished: boolean;
  assessmentMode: string;
  attempts: number;
  canEdit: boolean;
};

export type DeveloperQuizQuestion = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  questionType: string;
  marks: number;
  options: Array<{ id: string; content: string; isCorrect: boolean }>;
  matches: Array<{ id: string; promptText: string; answerText: string }>;
};

export type DeveloperQuizQuestions = {
  quiz: DeveloperQuizSummary;
  questions: DeveloperQuizQuestion[];
};
