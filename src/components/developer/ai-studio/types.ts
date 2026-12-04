import type { useAuthFetch } from "@/hooks/use-auth-fetch";

/** Client-side boundaries for the Phase 9 AI Studio. No credentials are stored here. */

export type AuthFetch = ReturnType<typeof useAuthFetch>;

export type ApiError = {
  code?: string;
  message?: string;
  fields?: Record<string, string>;
};

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ListEnvelope<T> = {
  ok?: boolean;
  items?: T[];
  pagination?: Pagination;
  error?: ApiError;
};

export type OptionRecord = {
  id: string;
  isActive?: boolean | null;
  name?: string | null;
  code?: string | null;
  description?: string | null;
  curriculumId?: string | null;
  curriculumSubjectId?: string | null;
  educationLevelId?: string | null;
  subjectId?: string | null;
  strandId?: string | null;
  subStrandId?: string | null;
  curriculumIndicatorId?: string | null;
  contentStandardId?: string | null;
};

export type StudioConfig = {
  configured: boolean;
  /** Set when a key is present but belongs to another vendor (e.g. an xAI key in GROQ_API_KEY). */
  keyIssue?: string | null;
  provider?: "gemini" | "groq" | "makenna";
  modelName: string;
  hourlyJobLimit: number;
  dailyTokenLimit: number;
  prompts: Array<{ generatorKey: string; code: string; version: number }>;
};

export type AiJob = {
  id: string;
  jobType: string;
  generationType: string;
  status: string;
  subjectId: string | null;
  ageGroupId: string | null;
  promptCode: string | null;
  promptVersion: number | null;
  modelName: string | null;
  tokensInput: number;
  tokensOutput: number;
  tokensTotal: number;
  progress: number;
  attempts: number;
  errorDetails: string | null;
  resultContentId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  payload: Record<string, unknown>;
  duplicate?: boolean;
};

export type AiGeneratedContent = {
  id: string;
  jobId: string;
  contentType: string;
  content: Record<string, unknown>;
  metadata: Record<string, unknown>;
  reviewStatus: string;
  safetyStatus: string;
  contentHash: string | null;
  hashMatches: boolean;
  version: number;
  publishedRefType: string | null;
  publishedRefId: string | null;
  publishedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
  /** Populated when a developer explicitly opted in to family notifications for this publish. */
  notification?: { scope: string; parentCount: number; childCount: number } | null;
  /** Audience the content was generated for; class audiences notify that class's families. */
  audience?: {
    scope: string;
    classNames: string[];
    childCount: number;
    familyCount: number;
  } | null;
};

export type AiPromptVersion = {
  id: string;
  code: string;
  name: string;
  generatorKey: string | null;
  category: string;
  description: string | null;
  version: number;
  isActive: boolean;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Older list responses omit prompt bodies; new versions include them when available. */
  systemPrompt?: string;
  userPromptTemplate?: string;
};

export type GenerationType = "lesson" | "quiz" | "material";

export type GenerationValues = {
  type: GenerationType;
  educationLevelId: string;
  classId: string;
  ageGroupId: string;
  subjectId: string;
  curriculumSubjectId: string;
  strandId: string;
  subStrandId: string;
  curriculumIndicatorId: string;
  topic: string;
  difficulty: number;
  durationMinutes: number;
  notes: string;
};
