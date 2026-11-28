export * from "./identity";
export * from "./parent-child";
export * from "./curriculum";
export * from "./learning";
export * from "./ai";
export * from "./assessment";
export * from "./gamification";
export * from "./administration";
export * from "./developer";

import { adminPermissions, emailVerifications, loginAttempts, passwordResets, roles, sessions, userRoles, users } from "./identity";
import { childCredentials, childPreferences, childSessions, childSettings, children, parentConsents, parentProfiles } from "./parent-child";
import { ageGroups, classes, contentStandards, curriculumIndicators, curricula, curriculumSubjects, educationLevels, learningObjectives, strands, subStrands, subjects } from "./curriculum";
import { lessonCurriculumMap, lessonProgress, lessonResources, lessonReviews, lessonSections, lessons } from "./learning";
import { aiConversations, aiGeneratedContent, aiGenerationJobs, aiMessages, aiModelConfigs, aiPrompts, aiSafetyEvents, aiUsageLogs } from "./ai";
import { quizzes, questions, questionOptions, quizAttempts, studentAnswers } from "./assessment";
import { achievements, certificates, dailyChallenges, gameScores, games, studentAchievements, studentLevels, xpTransactions } from "./gamification";
import { announcements, auditLogs, dataDeletionRequests, featureFlags, notifications, systemSettings } from "./administration";
import { adminSetupTokens, authMfaChallenges, permissionDefinitions, resourceAssets, rolePermissions, superAdminMfa } from "./developer";

export const schema = {
  users,
  roles,
  userRoles,
  sessions,
  emailVerifications,
  passwordResets,
  loginAttempts,
  adminPermissions,
  parentProfiles,
  children,
  childCredentials,
  childSessions,
  parentConsents,
  childPreferences,
  childSettings,
  curricula,
  educationLevels,
  classes,
  ageGroups,
  subjects,
  curriculumSubjects,
  strands,
  subStrands,
  contentStandards,
  curriculumIndicators,
  learningObjectives,
  lessons,
  lessonSections,
  lessonResources,
  lessonCurriculumMap,
  lessonProgress,
  lessonReviews,
  aiGenerationJobs,
  aiGeneratedContent,
  aiPrompts,
  aiModelConfigs,
  aiConversations,
  aiMessages,
  aiUsageLogs,
  aiSafetyEvents,
  quizzes,
  questions,
  questionOptions,
  quizAttempts,
  studentAnswers,
  games,
  gameScores,
  achievements,
  studentAchievements,
  xpTransactions,
  studentLevels,
  certificates,
  dailyChallenges,
  notifications,
  announcements,
  auditLogs,
  systemSettings,
  dataDeletionRequests,
  featureFlags,
  superAdminMfa,
  authMfaChallenges,
  adminSetupTokens,
  permissionDefinitions,
  rolePermissions,
  resourceAssets,
};
