/**
 * Pure copy helpers for family-facing publication notifications.
 *
 * The database and push layers live in `src/services/content-notifications.ts`;
 * keeping the wording here makes it testable without a server environment.
 */

export type ContentKind = "lesson" | "quiz" | "material";

export type ContentAudienceScope = "classes" | "all";

export type ContentAudience = {
  scope: ContentAudienceScope;
  classNames: string[];
  childCount: number;
  familyCount: number;
};

export type PublishedContentNotification = {
  title: string;
  body: string;
};

export function isContentNotificationEligible(input: {
  ageYears: number;
  minAge: number;
  maxAge: number;
  permissionEnabled: boolean;
}): boolean {
  return input.permissionEnabled && input.ageYears >= input.minAge && input.ageYears <= input.maxAge;
}

export const NOTIFICATION_TITLE_MAX = 150;
const NOTIFICATION_BODY_MAX = 240;

function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

export function truncateNotificationTitle(value: string): string {
  return truncate(value, NOTIFICATION_TITLE_MAX);
}

function classLabel(classNames: string[]): string {
  const unique = [...new Set(classNames.map((name) => name.trim()).filter(Boolean))];
  if (unique.length === 0) return "";
  if (unique.length === 1) return unique[0]!;
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique[0]}, ${unique[1]} and ${unique.length - 2} more`;
}

/**
 * Builds the in-app and push copy for a newly published lesson, quiz or study
 * pack. Class-targeted content names the class; catalogue content says it is
 * simply published.
 */
export function publishedContentCopy(input: {
  kind: ContentKind;
  contentTitle: string;
  scope: ContentAudienceScope;
  classNames?: string[];
}): PublishedContentNotification {
  const label = input.kind === "quiz" ? "quiz" : input.kind === "material" ? "study pack" : "lesson";
  const classes = classLabel(input.classNames ?? []);
  const title =
    input.scope === "classes" && classes
      ? `New ${label} for ${classes}`
      : `New ${label} published`;
  const body = truncate(`“${input.contentTitle.trim()}” is ready to explore.`, NOTIFICATION_BODY_MAX);
  return { title: truncateNotificationTitle(title), body };
}

/** The child-portal destination for a published lesson, quiz or study pack. */
export function publishedContentChildUrl(kind: ContentKind, id: string): string {
  return kind === "quiz"
    ? `/student/quizzes/${encodeURIComponent(id)}`
    : `/student/lessons/${encodeURIComponent(id)}`;
}

