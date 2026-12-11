import { GAME_ENGINES, GAME_TYPES } from "@/lib/games/catalog";

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "select"
  | "json"
  | "datetime";

export type UiField = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  /** When set, the field renders as a select fed by this endpoint instead of literal options. */
  optionsEndpoint?: string;
  /** Label key used to humanise dynamic options; defaults to "name". */
  optionsLabelKey?: string;
};

export type UiColumn = {
  key: string;
  label: string;
  kind?: "text" | "date" | "boolean" | "status" | "json";
};

export type BulkAction = {
  /** Identifier sent to the resource's /bulk endpoint. */
  action: string;
  label: string;
  /** Confirmation prompt; {count} is replaced with the number of selected rows. */
  confirm: string;
  tone?: "default" | "danger";
};

export type ResourceUiConfig = {
  key: string;
  title: string;
  description: string;
  api: string;
  searchPlaceholder: string;
  filters: { value: string; label: string }[];
  fields: UiField[];
  columns: UiColumn[];
  allowCreate: boolean;
  allowEdit: boolean;
  allowDelete: boolean;
  /** Optional bulk actions shown when rows are selected. */
  bulkActions?: BulkAction[];
  /** Optional per-row link, with `{id}` replaced by the row ID. */
  rowLink?: { label: string; hrefTemplate: string };
  additionalRowLink?: { label: string; hrefTemplate: string };
};

const tf = (name: string, label: string, required = false): UiField => ({ name, label, type: "text", required });
const num = (name: string, label: string, required = false): UiField => ({ name, label, type: "number", required });
const bool = (name: string, label: string): UiField => ({ name, label, type: "boolean" });
const area = (name: string, label: string, required = false): UiField => ({ name, label, type: "textarea", required });
const sel = (name: string, label: string, options: string[]): UiField => ({
  name,
  label,
  type: "select",
  options: options.map((value) => ({ value, label: value.replaceAll("_", " ") })),
});

const selFromEndpoint = (name: string, label: string, optionsEndpoint: string, required = false, optionsLabelKey = "name"): UiField => ({
  name,
  label,
  type: "select",
  required,
  optionsEndpoint,
  optionsLabelKey,
});

const ageRangeFields: UiField[] = [num("minAge", "Minimum age"), num("maxAge", "Maximum age")];

export const resourceConfigs: Record<string, ResourceUiConfig> = {
  roles: {
    key: "roles",
    title: "Roles",
    description: "Define platform roles and the permissions attached to them.",
    api: "/api/developer/roles",
    searchPlaceholder: "Search roles…",
    filters: [],
    fields: [tf("code", "Code", true), tf("name", "Name", true), area("description", "Description")],
    columns: [{ key: "code", label: "Code" }, { key: "name", label: "Name" }, { key: "description", label: "Description" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  permissions: {
    key: "permissions",
    title: "Permission catalogue",
    description: "The developer permission codes available to assign to roles.",
    api: "/api/developer/permissions",
    searchPlaceholder: "Search permissions…",
    filters: [],
    fields: [tf("code", "Code", true), tf("name", "Name", true), area("description", "Description")],
    columns: [{ key: "code", label: "Code" }, { key: "name", label: "Name" }, { key: "description", label: "Description" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  curriculum: {
    key: "curriculum",
    title: "Curriculum",
    description: "Manage curriculum editions and publication state.",
    api: "/api/developer/curriculum",
    searchPlaceholder: "Search curricula…",
    filters: [
      { value: "", label: "All statuses" },
      { value: "draft", label: "Draft" },
      { value: "published", label: "Published" },
      { value: "archived", label: "Archived" },
    ],
    fields: [
      tf("code", "Code", true), tf("name", "Name", true), tf("version", "Version", true),
      sel("status", "Status", ["draft", "published", "archived"]), area("description", "Description"),
      area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL"),
    ],
    columns: [
      { key: "code", label: "Code" }, { key: "name", label: "Name" },
      { key: "framework", label: "Framework" }, { key: "version", label: "Version" },
      { key: "status", label: "Status", kind: "status" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  curriculumImports: {
    key: "curriculumImports",
    title: "Import history",
    description: "Source-backed curriculum imports with counts and audit references.",
    api: "/api/developer/curriculumImports",
    searchPlaceholder: "Search imports…",
    filters: [],
    fields: [],
    columns: [
      { key: "framework", label: "Framework" }, { key: "version", label: "Version" },
      { key: "sourceReference", label: "Source" }, { key: "status", label: "Status", kind: "status" },
      { key: "createdCount", label: "Created" }, { key: "duplicateCount", label: "Duplicates" },
      { key: "errorCount", label: "Errors" }, { key: "createdAt", label: "When", kind: "date" },
    ],
    allowCreate: false,
    allowEdit: false,
    allowDelete: false,
  },
  educationLevels: {
    key: "educationLevels",
    title: "Education levels",
    description: "Kindergarten, Primary and Junior High School levels.",
    api: "/api/developer/educationLevels",
    searchPlaceholder: "Search education levels…",
    filters: [],
    fields: [tf("code", "Code", true), tf("name", "Name", true), num("displayOrder", "Display order")],
    columns: [{ key: "code", label: "Code" }, { key: "name", label: "Level" }, { key: "displayOrder", label: "Order" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  classes: {
    key: "classes",
    title: "School classes",
    description: "Classes are separate from age groups and belong to an education level.",
    api: "/api/developer/classes",
    searchPlaceholder: "Search classes…",
    filters: [],
    fields: [
      tf("code", "Code", true), tf("name", "Name", true),
      selFromEndpoint("educationLevelId", "Education level", "/api/developer/educationLevels", true),
      num("minAge", "Minimum age"), num("maxAge", "Maximum age"),
    ],
    columns: [
      { key: "code", label: "Code" }, { key: "name", label: "Class" },
      { key: "educationLevelId", label: "Education level" }, { key: "minAge", label: "Min age" },
      { key: "maxAge", label: "Max age" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  ageGroups: {
    key: "ageGroups",
    title: "Age groups",
    description: "Age bands used by the student portal, independent of school class.",
    api: "/api/developer/ageGroups",
    searchPlaceholder: "Search age groups…",
    filters: [],
    fields: [tf("code", "Code", true), tf("name", "Name", true), num("minAge", "Minimum age", true), num("maxAge", "Maximum age", true)],
    columns: [{ key: "code", label: "Code" }, { key: "name", label: "Age group" }, { key: "minAge", label: "Min" }, { key: "maxAge", label: "Max" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  subjects: {
    key: "subjects",
    title: "Subjects",
    description: "Curriculum subjects shown across the student portal.",
    api: "/api/developer/subjects",
    searchPlaceholder: "Search subjects…",
    filters: [
      { value: "", label: "All subjects" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [
      selFromEndpoint("curriculumId", "Curriculum version", "/api/developer/curriculum", true), tf("code", "Code", true), tf("name", "Name", true),
      area("description", "Description"), num("displayOrder", "Display order"), tf("iconName", "Icon name"),
      tf("color", "Colour"), bool("isActive", "Active"), ...ageRangeFields,
    ],
    columns: [{ key: "name", label: "Subject" }, { key: "code", label: "Code" }, { key: "displayOrder", label: "Order" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  curriculumSubjects: {
    key: "curriculumSubjects",
    title: "Curriculum subjects",
    description: "Links subjects to a curriculum version for taxonomy and lesson mapping.",
    api: "/api/developer/curriculumSubjects",
    searchPlaceholder: "Search curriculum subjects…",
    filters: [],
    fields: [selFromEndpoint("curriculumId", "Curriculum version", "/api/developer/curriculum", true), selFromEndpoint("subjectId", "Subject", "/api/developer/subjects", true)],
    columns: [{ key: "curriculumId", label: "Curriculum version" }, { key: "subjectId", label: "Subject" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  strands: {
    key: "strands",
    title: "Strands",
    description: "Top-level curriculum strands with source references.",
    api: "/api/developer/strands",
    searchPlaceholder: "Search strands…",
    filters: [],
    fields: [selFromEndpoint("curriculumSubjectId", "Curriculum subject", "/api/developer/curriculumSubjects", true), tf("code", "Code"), tf("name", "Name", true), area("description", "Description"), area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL")],
    columns: [{ key: "name", label: "Strand" }, { key: "code", label: "Code" }, { key: "curriculumSubjectId", label: "Curriculum subject" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  subStrands: {
    key: "subStrands",
    title: "Sub-strands",
    description: "Sub-strands nested under a curriculum strand.",
    api: "/api/developer/subStrands",
    searchPlaceholder: "Search sub-strands…",
    filters: [],
    fields: [selFromEndpoint("strandId", "Strand", "/api/developer/strands", true), tf("code", "Code"), tf("name", "Name", true), area("description", "Description"), area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL")],
    columns: [{ key: "name", label: "Sub-strand" }, { key: "code", label: "Code" }, { key: "strandId", label: "Strand" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  contentStandards: {
    key: "contentStandards",
    title: "Content standards",
    description: "Content standards with nullable source-backed codes.",
    api: "/api/developer/contentStandards",
    searchPlaceholder: "Search content standards…",
    filters: [],
    fields: [selFromEndpoint("subStrandId", "Sub-strand", "/api/developer/subStrands", true, "name"), tf("indicatorCode", "Code"), area("description", "Description"), area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL")],
    columns: [
      { key: "subjectName", label: "Subject" },
      { key: "gradeLabel", label: "Grade" },
      { key: "indicatorCode", label: "Code" },
      { key: "description", label: "Standard" },
      { key: "subStrandName", label: "Sub-strand" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  curriculumIndicators: {
    key: "curriculumIndicators",
    title: "Curriculum indicators",
    description: "Indicators belong to a content standard and keep their source reference.",
    api: "/api/developer/curriculumIndicators",
    searchPlaceholder: "Search indicators…",
    filters: [],
    fields: [selFromEndpoint("contentStandardId", "Content standard", "/api/developer/contentStandards", true, "name"), tf("code", "Code"), area("description", "Description"), area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL")],
    columns: [
      { key: "subjectName", label: "Subject" },
      { key: "gradeLabel", label: "Grade" },
      { key: "code", label: "Code" },
      { key: "description", label: "Indicator" },
      { key: "standardCode", label: "Standard" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  learningObjectives: {
    key: "learningObjectives",
    title: "Learning objectives",
    description: "Objectives mapped to curriculum indicators.",
    api: "/api/developer/learningObjectives",
    searchPlaceholder: "Search learning objectives…",
    filters: [],
    fields: [selFromEndpoint("curriculumIndicatorId", "Indicator", "/api/developer/curriculumIndicators", true), tf("code", "Code"), area("description", "Description", true), area("sourceReference", "Source reference"), tf("sourceUrl", "Source URL")],
    columns: [{ key: "description", label: "Objective" }, { key: "code", label: "Code" }, { key: "curriculumIndicatorId", label: "Indicator" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  lessons: {
    key: "lessons",
    title: "Lessons",
    description: "Edit lesson details here. Use the Lessons workflow to submit, approve, publish or archive.",
    api: "/api/developer/lessons",
    searchPlaceholder: "Search lessons…",
    filters: [
      { value: "", label: "All states" },
      { value: "draft", label: "Draft" },
      { value: "in_review", label: "In review" },
      { value: "approved", label: "Approved" },
      { value: "published", label: "Published" },
      { value: "archived", label: "Archived" },
    ],
    fields: [
      selFromEndpoint("subjectId", "Subject", "/api/developer/subjects", true), tf("code", "Code", true), tf("title", "Title", true),
      area("description", "Description"), num("difficulty", "Difficulty"), num("estimatedMinutes", "Minutes"),
      num("sortOrder", "Sort order"), num("xpReward", "XP reward"), ...ageRangeFields,
      { name: "translations", label: "Translations (JSON)", type: "json", help: "Optional per-language lesson copy. Keys: en, twi, ga, ewe, ha. Section text is matched by section id, e.g. {\"twi\":{\"title\":\"…\",\"sections\":{\"<sectionId>\":{\"content\":\"…\"}}}}" },
    ],
    columns: [
      { key: "title", label: "Lesson" }, { key: "subjectId", label: "Subject ID" },
      { key: "status", label: "Status", kind: "status" }, { key: "xpReward", label: "XP" },
      { key: "updatedAt", label: "Updated", kind: "date" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    bulkActions: [
      { action: "archive", label: "Archive selected", confirm: "Archive {count} selected lesson(s)? Published lessons stop being visible to learners." },
      { action: "delete", label: "Delete selected", confirm: "Permanently delete {count} selected lesson(s) and their sections?", tone: "danger" },
    ],
    additionalRowLink: {
      label: "Edit curriculum mappings",
      hrefTemplate: "/developer/lessons/{id}/curriculum",
    },
  },
  quizzes: {
    key: "quizzes",
    title: "Quizzes",
    description: "Manage quiz catalogue, publishing and scoring rules.",
    api: "/api/developer/quizzes",
    searchPlaceholder: "Search quizzes…",
    filters: [
      { value: "", label: "All quizzes" },
      { value: "true", label: "Published" },
      { value: "false", label: "Unpublished" },
    ],
    fields: [
      selFromEndpoint("curriculumSubjectId", "Curriculum subject", "/api/developer/curriculum-subject-options", true),
      tf("code", "Code", true), tf("title", "Title", true),
      area("description", "Description"), num("difficulty", "Difficulty"), num("timeLimitSeconds", "Time limit (seconds)"),
      num("passingScore", "Passing score"), num("sortOrder", "Sort order"), num("xpReward", "XP reward"),
      sel("assessmentMode", "Assessment mode", ["quiz", "practice", "topic_assessment"]),
      bool("shuffleQuestions", "Shuffle questions"), bool("shuffleOptions", "Shuffle options"),
      num("maxAttempts", "Maximum attempts (0 = unlimited)"), num("cooldownMinutes", "Cooldown (minutes)"),
      ...ageRangeFields, bool("isPublished", "Published"),
    ],
    columns: [{ key: "title", label: "Quiz" }, { key: "code", label: "Code" }, { key: "assessmentMode", label: "Mode" }, { key: "passingScore", label: "Pass mark" }, { key: "isPublished", label: "Published", kind: "boolean" }],
    allowCreate: false,
    allowEdit: true,
    allowDelete: true,
    bulkActions: [
      { action: "publish", label: "Publish selected", confirm: "Publish {count} selected quiz(zes)? Family notifications follow the usual publish rules." },
      { action: "unpublish", label: "Unpublish selected", confirm: "Unpublish {count} selected quiz(zes)?" },
      { action: "delete", label: "Delete selected", confirm: "Permanently delete {count} selected quiz(zes)? Questions and attempts may be removed.", tone: "danger" },
    ],
    rowLink: { label: "Edit questions", hrefTemplate: "/developer/quizzes/{id}/questions" },
    additionalRowLink: {
      label: "Edit curriculum topic",
      hrefTemplate: "/developer/quizzes/{id}/curriculum",
    },
  },
  games: {
    key: "games",
    title: "Games",
    description: "Learning games available to students.",
    api: "/api/developer/games",
    searchPlaceholder: "Search games…",
    filters: [
      { value: "", label: "All games" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [tf("code", "Code", true), tf("title", "Title", true), area("description", "Description"), sel("gameType", "Game type", GAME_TYPES), num("rewardXp", "XP reward"), num("displayOrder", "Display order"), area("instructions", "Instructions"), { name: "config", label: "Game config (JSON)", type: "json", placeholder: '{\n  "engine": "maths-challenge",\n  "questionCount": 6\n}', help: `Optional JSON object. "engine" must be one of: ${GAME_ENGINES.join(", ")}. "questionCount" is a whole number from 3 to 20 (default 6; younger bands play fewer). Leave blank to use the game type's default engine. If the engine differs from that default, the engine's generic content is used instead of the game type's content pack.` }, ...ageRangeFields, bool("isActive", "Active")],
    columns: [{ key: "title", label: "Game" }, { key: "gameType", label: "Type" }, { key: "rewardXp", label: "XP" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  gameQuestions: {
    key: "gameQuestions",
    title: "Game questions",
    description: "Custom question banks that replace a game's generated round.",
    api: "/api/developer/gameQuestions",
    searchPlaceholder: "Search game questions…",
    filters: [
      { value: "", label: "All questions" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [
      { ...selFromEndpoint("gameId", "Game", "/api/developer/games", true, "title"), help: "The game this question belongs to. The game's engine decides how the question is played." },
      { ...num("position", "Position"), help: "Lower numbers are shown first. Sessions then shuffle the usable questions for replay value." },
      area("prompt", "Prompt", true),
      area("passage", "Passage"),
      { ...tf("image", "Image"), help: "Short text or an emoji, used by memory cards and picture prompts." },
      { name: "choices", label: "Choices (JSON)", type: "json", placeholder: '["cat", "dog", "sun"]', help: 'Optional JSON array of at least two strings. Choice quizzes show these as options. Ordering games use the answer sequence instead.' },
      { name: "buckets", label: "Buckets (JSON)", type: "json", placeholder: '["Living", "Non-living"]', help: 'Sorting games need a JSON array of at least two bucket labels. The answer must be one of the buckets.' },
      bool("ordered", "Ordered answer"),
      { name: "answer", label: "Answer (JSON)", type: "json", required: true, placeholder: '"cat"', help: 'A JSON string such as "cat", or an array of strings such as ["Wake up", "Eat breakfast"] for ordering games. Answers are never sent to the browser.' },
      { ...tf("pairId", "Pair ID"), help: "Memory cards: give two cards the same pair ID and image to make a matching pair." },
      area("explanation", "Explanation"),
      bool("isActive", "Active"),
    ],
    columns: [
      { key: "prompt", label: "Question" },
      { key: "position", label: "Position" },
      { key: "isActive", label: "Active", kind: "boolean" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  achievements: {
    key: "achievements",
    title: "Achievements",
    description: "Badges and milestones students can unlock.",
    api: "/api/developer/achievements",
    searchPlaceholder: "Search achievements…",
    filters: [
      { value: "", label: "All achievements" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [tf("code", "Code", true), tf("title", "Title", true), area("description", "Description"), tf("iconName", "Icon"), num("displayOrder", "Display order"), ...ageRangeFields, bool("isActive", "Active")],
    columns: [{ key: "title", label: "Achievement" }, { key: "code", label: "Code" }, { key: "displayOrder", label: "Order" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  badges: {
    key: "badges",
    title: "Badges",
    description: "Server-evaluated badges with XP and star rewards.",
    api: "/api/developer/badges",
    searchPlaceholder: "Search badges…",
    filters: [
      { value: "", label: "All badges" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [
      tf("code", "Code", true), tf("title", "Title", true), area("description", "Description"), tf("iconName", "Icon"),
      { name: "criteria", label: "Criteria (JSON)", type: "json", help: "Example: {\"type\":\"quiz_count\",\"threshold\":3}" },
      num("rewardXp", "XP reward"), num("rewardStars", "Star reward"), num("displayOrder", "Display order"),
      ...ageRangeFields, bool("isActive", "Active"),
    ],
    columns: [{ key: "title", label: "Badge" }, { key: "code", label: "Code" }, { key: "rewardXp", label: "XP" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  rewardRules: {
    key: "rewardRules",
    title: "Reward rules",
    description: "Backend XP and star rules used when awarding learning rewards.",
    api: "/api/developer/rewardRules",
    searchPlaceholder: "Search reward rules…",
    filters: [
      { value: "", label: "All rules" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [
      tf("code", "Code", true), tf("actionKey", "Action key", true), area("description", "Description"),
      num("xpAmount", "XP amount"), num("starsAmount", "Star amount"), num("maxPerDay", "Daily cap (0 = unlimited)"),
      bool("isActive", "Active"),
    ],
    columns: [{ key: "code", label: "Rule" }, { key: "actionKey", label: "Action" }, { key: "xpAmount", label: "XP" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  certificateTemplates: {
    key: "certificateTemplates",
    title: "Certificate templates",
    description: "Templates used to issue certificates for assessment milestones.",
    api: "/api/developer/certificateTemplates",
    searchPlaceholder: "Search certificate templates…",
    filters: [
      { value: "", label: "All templates" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [
      tf("code", "Code", true), tf("title", "Title", true), area("description", "Description"),
      { name: "criteria", label: "Criteria (JSON)", type: "json", help: "Example: {\"issue\":{\"event\":\"quiz\",\"minScore\":80}}. Legacy {\"type\":\"quiz_mastery\",\"score\":90} still works." },
      num("displayOrder", "Display order"), bool("isActive", "Active"),
    ],
    columns: [{ key: "title", label: "Template" }, { key: "code", label: "Code" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  certificates: {
    key: "certificates",
    title: "Certificates",
    description: "Certificates issued to students from real learning activity.",
    api: "/api/developer/certificates",
    searchPlaceholder: "Search certificates…",
    filters: [],
    fields: [tf("childId", "Student ID", true), tf("code", "Code", true), tf("title", "Title", true), { name: "issuedAt", label: "Issued at", type: "datetime", required: true }, { name: "metadata", label: "Metadata (JSON)", type: "json" }],
    columns: [{ key: "title", label: "Certificate" }, { key: "code", label: "Code" }, { key: "childId", label: "Student ID" }, { key: "issuedAt", label: "Issued", kind: "date" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  announcements: {
    key: "announcements",
    title: "Announcements",
    description: "Platform-wide announcements for parent and student audiences.",
    api: "/api/developer/announcements",
    searchPlaceholder: "Search announcements…",
    filters: [
      { value: "", label: "All audiences" },
      { value: "all", label: "Everyone" },
      { value: "parents", label: "Parents" },
      { value: "students", label: "Students" },
      { value: "admins", label: "Admins" },
    ],
    fields: [tf("code", "Code", true), tf("title", "Title", true), area("body", "Body", true), sel("audience", "Audience", ["all", "parents", "students", "admins"]), bool("isPublished", "Published")],
    columns: [{ key: "title", label: "Title" }, { key: "audience", label: "Audience" }, { key: "isPublished", label: "Published", kind: "boolean" }, { key: "createdAt", label: "Created", kind: "date" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  featureFlags: {
    key: "featureFlags",
    title: "Feature flags",
    description: "Gradual rollout controls for experimental features.",
    api: "/api/developer/featureFlags",
    searchPlaceholder: "Search feature flags…",
    filters: [
      { value: "", label: "All flags" },
      { value: "true", label: "Enabled" },
      { value: "false", label: "Disabled" },
    ],
    fields: [tf("key", "Key", true), bool("enabled", "Enabled"), num("rolloutPercent", "Rollout %"), area("description", "Description")],
    columns: [{ key: "key", label: "Flag" }, { key: "enabled", label: "Enabled", kind: "boolean" }, { key: "rolloutPercent", label: "Rollout" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  aiPrompts: {
    key: "aiPrompts",
    title: "AI prompts",
    description: "Versioned prompts used by the AI tutor and content generators.",
    api: "/api/developer/aiPrompts",
    searchPlaceholder: "Search prompts…",
    filters: [],
    fields: [
      tf("code", "Code", true), tf("name", "Name", true), tf("generatorKey", "Generator key"),
      tf("category", "Category"), area("description", "Description"),
      area("systemPrompt", "System prompt", true), area("userPromptTemplate", "User prompt template", true),
      num("version", "Version"), bool("isActive", "Active"),
    ],
    columns: [
      { key: "name", label: "Prompt" }, { key: "code", label: "Code" },
      { key: "generatorKey", label: "Generator" }, { key: "version", label: "Version" },
      { key: "isActive", label: "Active", kind: "boolean" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: false,
  },
  aiModels: {
    key: "aiModels",
    title: "AI models",
    description: "Provider/model configuration. Secret-like config values are masked.",
    api: "/api/developer/aiModels",
    searchPlaceholder: "Search models…",
    filters: [
      { value: "", label: "All models" },
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
    fields: [sel("provider", "Provider", ["gemini", "groq", "makenna"]), tf("modelName", "Model name", true), { name: "config", label: "Config (JSON)", type: "json", help: "Never enter API keys here. Secrets stay in environment variables." }, bool("isActive", "Active")],
    columns: [{ key: "provider", label: "Provider" }, { key: "modelName", label: "Model" }, { key: "config", label: "Config", kind: "json" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  aiJobs: {
    key: "aiJobs",
    title: "Generation history",
    description: "Real AI generation jobs recorded in the database.",
    api: "/api/developer/aiJobs",
    searchPlaceholder: "Search jobs…",
    filters: [
      { value: "", label: "All jobs" },
      { value: "queued", label: "Queued" },
      { value: "running", label: "Running" },
      { value: "completed", label: "Completed" },
      { value: "failed", label: "Failed" },
    ],
    fields: [tf("jobType", "Job type", true), sel("status", "Status", ["queued", "running", "completed", "failed", "cancelled"]), { name: "payload", label: "Payload (JSON)", type: "json" }],
    columns: [
      { key: "generationType", label: "Type" }, { key: "status", label: "Status", kind: "status" },
      { key: "modelName", label: "Model" }, { key: "tokensTotal", label: "Tokens" },
      { key: "createdAt", label: "Created", kind: "date" },
    ],
    allowCreate: false,
    allowEdit: false,
    allowDelete: false,
  },
  notifications: {
    key: "notifications",
    title: "Notifications",
    description: "Notifications delivered to accounts from real platform activity.",
    api: "/api/developer/notifications",
    searchPlaceholder: "Search notifications…",
    filters: [
      { value: "", label: "All notifications" },
      { value: "true", label: "Read" },
      { value: "false", label: "Unread" },
    ],
    fields: [
      tf("userId", "User ID", true), tf("type", "Type", true), tf("title", "Title", true),
      area("body", "Body"), bool("read", "Read"),
    ],
    columns: [
      { key: "title", label: "Title" }, { key: "userId", label: "User ID" },
      { key: "type", label: "Type" }, { key: "read", label: "Read", kind: "boolean" },
      { key: "createdAt", label: "Created", kind: "date" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    bulkActions: [
      { action: "mark_read", label: "Mark read", confirm: "Mark {count} selected notification(s) as read?" },
      { action: "mark_unread", label: "Mark unread", confirm: "Mark {count} selected notification(s) as unread?" },
      { action: "delete", label: "Delete selected", confirm: "Permanently delete {count} selected notification(s)?", tone: "danger" },
    ],
  },
  auditLogs: {
    key: "auditLogs",
    title: "Audit logs",
    description: "Immutable record of sensitive administrative operations.",
    api: "/api/developer/auditLogs",
    searchPlaceholder: "Search actions, entities or actors…",
    filters: [
      { value: "", label: "All entities" },
      { value: "user", label: "Users" },
      { value: "child", label: "Students" },
      { value: "lesson", label: "Lessons" },
    ],
    fields: [],
    columns: [
      { key: "action", label: "Action" }, { key: "entityType", label: "Entity" },
      { key: "entityId", label: "Entity ID" }, { key: "actorId", label: "Actor" },
      { key: "createdAt", label: "When", kind: "date" },
    ],
    allowCreate: false,
    allowEdit: false,
    allowDelete: false,
  },
};

export const developerNav = [
  { href: "/developer/dashboard", label: "Overview", icon: "LayoutDashboard" },
  { href: "/developer/users", label: "Users", icon: "Users" },
  { href: "/developer/students", label: "Students", icon: "GraduationCap" },
  { href: "/developer/roles", label: "Roles", icon: "ShieldCheck" },
  { href: "/developer/curriculum", label: "Curriculum", icon: "BookOpen" },
  { href: "/developer/curriculum/taxonomy", label: "Taxonomy", icon: "Network" },
  { href: "/developer/curriculum/import", label: "Curriculum import", icon: "Upload" },
  { href: "/developer/subjects", label: "Subjects", icon: "Library" },
  { href: "/developer/content-coverage", label: "Content coverage", icon: "BarChart3" },
  { href: "/developer/alphabet", label: "Alphabet", icon: "Library" },
  { href: "/developer/lessons", label: "Lessons", icon: "BookOpen" },
  { href: "/developer/lessons/builder", label: "Lesson builder", icon: "PenLine" },
  { href: "/developer/ai-studio", label: "AI Studio", icon: "Sparkles" },
  { href: "/developer/ai-review", label: "AI Review", icon: "ClipboardCheck" },
  { href: "/developer/ai-tutor", label: "AI Tutor", icon: "Bot" },
  { href: "/developer/ai-evaluation", label: "AI Evaluation", icon: "Gauge" },
  { href: "/developer/quizzes", label: "Quizzes", icon: "HelpCircle" },
  { href: "/developer/quizzes/builder", label: "Quiz builder", icon: "PenLine" },
  { href: "/developer/games", label: "Games", icon: "Gamepad2" },
  { href: "/developer/game-questions", label: "Game questions", icon: "ListChecks" },
  { href: "/developer/achievements", label: "Achievements", icon: "Trophy" },
  { href: "/developer/badges", label: "Badges", icon: "BadgeCheck" },
  { href: "/developer/reward-rules", label: "Reward rules", icon: "Coins" },
  { href: "/developer/certificate-templates", label: "Certificate templates", icon: "Award" },
  { href: "/developer/certificates", label: "Certificates", icon: "Award" },
  { href: "/developer/analytics", label: "Analytics", icon: "BarChart3" },
  { href: "/developer/notifications", label: "Notifications", icon: "Bell" },
  { href: "/developer/support", label: "Support", icon: "MessageSquare" },
  { href: "/developer/audit-logs", label: "Audit logs", icon: "ScrollText" },
  { href: "/developer/telemetry", label: "Client errors", icon: "Activity" },
  { href: "/developer/settings", label: "Settings", icon: "Settings" },
] as const;
