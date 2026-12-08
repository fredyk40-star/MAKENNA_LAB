export * from "./identity";
export * from "./parent-child";
export * from "./curriculum";
export * from "./learning";
export * from "./alphabet";
export * from "./numbers";
export * from "./ai";
export * from "./assessment";
export * from "./gamification";
export * from "./administration";
export * from "./developer";
export * from "./school";
export * from "./vocabulary";
export * from "./support";

import { adminPermissions, emailVerifications, loginAttempts, passwordResets, roles, sessions, userRoles, users } from "./identity";
import { childAccountRequests, childCredentials, childPreferences, childSessions, childSettings, children, parentConsents, parentDigestSends, parentProfiles } from "./parent-child";
import { ageGroups, classes, contentStandards, curricula, curriculumImports, curriculumIndicators, curriculumSubjects, educationLevels, learningObjectives, strands, subStrands, subjectEducationLevels, subjects } from "./curriculum";
import { lessonClasses, lessonCurriculumMap, lessonCurriculumMappings, lessonExercises, lessonObjectives, lessonProgress, lessonResources, lessonReviews, lessonSections, lessons } from "./learning";
import { aiConversations, aiGeneratedContent, aiGenerationJobs, aiMessages, aiModelConfigs, aiPrompts, aiSafetyEvents, aiTutorSettings, aiUsageLogs } from "./ai";
import { quizzes, questions, questionMatches, questionOptions, quizAttempts, quizClasses, studentAnswers } from "./assessment";
import { achievements, badges, certificateTemplates, certificates, childDailyLearningAssignments, dailyChallengeClaims, dailyChallenges, dailyLearningActivities, gameQuestions, gameScores, gameSessions, games, rewardRules, studentAchievements, studentBadges, studentLevels, studentStreaks, xpTransactions } from "./gamification";
import { announcements, auditLogs, clientEvents, consentReceipts, dataDeletionRequests, deletionCompletions, featureFlags, notificationEvents, notificationPreferences, notifications, pushOutbox, pushSubscriptions, rateLimitBuckets, studentNotifications, systemSettings } from "./administration";
import { adminSetupTokens, authMfaChallenges, permissionDefinitions, resourceAssets, rolePermissions, superAdminMfa } from "./developer";
import { classAssignments, classQuizAssignments, teacherClassLinks } from "./school";
import { numberActivityProgress } from "./numbers";
import { vocabularyProgress, vocabularyWords } from "./vocabulary";
import { supportChatMessages, supportChats } from "./support";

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
  childAccountRequests,
  childCredentials,
  childSessions,
  parentConsents,
  childPreferences,
  childSettings,
  parentDigestSends,
  curricula,
  curriculumImports,
  educationLevels,
  classes,
  ageGroups,
  subjects,
  curriculumSubjects,
  subjectEducationLevels,
  strands,
  subStrands,
  contentStandards,
  curriculumIndicators,
  learningObjectives,
  lessons,
  lessonSections,
  lessonResources,
  lessonExercises,
  lessonObjectives,
  lessonClasses,
  lessonCurriculumMap,
  lessonCurriculumMappings,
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
  aiTutorSettings,
  quizzes,
  quizClasses,
  questions,
  questionOptions,
  questionMatches,
  quizAttempts,
  studentAnswers,
  games,
  gameQuestions,
  gameScores,
  gameSessions,
  achievements,
  studentAchievements,
  badges,
  studentBadges,
  rewardRules,
  studentStreaks,
  xpTransactions,
  studentLevels,
  certificates,
  certificateTemplates,
  dailyChallenges,
  dailyChallengeClaims,
  dailyLearningActivities,
  childDailyLearningAssignments,
  notifications,
  studentNotifications,
  pushSubscriptions,
  notificationPreferences,
  notificationEvents,
  pushOutbox,
  announcements,
  auditLogs,
  consentReceipts,
  systemSettings,
  dataDeletionRequests,
  deletionCompletions,
  featureFlags,
  rateLimitBuckets,
  superAdminMfa,
  authMfaChallenges,
  adminSetupTokens,
  permissionDefinitions,
  rolePermissions,
  resourceAssets,
  clientEvents,
  teacherClassLinks,
  classAssignments,
  classQuizAssignments,
  numberActivityProgress,
  vocabularyWords,
  vocabularyProgress,
  supportChats,
  supportChatMessages,
};
