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
