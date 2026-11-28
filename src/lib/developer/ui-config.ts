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
};

export type UiColumn = {
  key: string;
  label: string;
  kind?: "text" | "date" | "boolean" | "status" | "json";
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
    fields: [tf("code", "Code", true), tf("name", "Name", true), tf("version", "Version"), sel("status", "Status", ["draft", "published", "archived"]), area("description", "Description")],
    columns: [{ key: "code", label: "Code" }, { key: "name", label: "Name" }, { key: "version", label: "Version" }, { key: "status", label: "Status", kind: "status" }],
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
      tf("curriculumId", "Curriculum ID", true), tf("code", "Code", true), tf("name", "Name", true),
      area("description", "Description"), num("displayOrder", "Display order"), tf("iconName", "Icon name"),
      tf("color", "Colour"), bool("isActive", "Active"), ...ageRangeFields,
    ],
    columns: [{ key: "name", label: "Subject" }, { key: "code", label: "Code" }, { key: "displayOrder", label: "Order" }, { key: "isActive", label: "Active", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
  },
  lessons: {
    key: "lessons",
    title: "Lessons",
    description: "Create drafts, submit for review, publish or archive learning content.",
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
      tf("subjectId", "Subject ID", true), tf("code", "Code", true), tf("title", "Title", true),
      area("description", "Description"), num("difficulty", "Difficulty"), num("estimatedMinutes", "Minutes"),
      num("sortOrder", "Sort order"), num("xpReward", "XP reward"), ...ageRangeFields,
      sel("status", "Status", ["draft", "in_review", "approved", "published", "archived"]),
      bool("isPublished", "Published to students"),
    ],
    columns: [
      { key: "title", label: "Lesson" }, { key: "subjectId", label: "Subject ID" },
      { key: "status", label: "Status", kind: "status" }, { key: "xpReward", label: "XP" },
      { key: "updatedAt", label: "Updated", kind: "date" },
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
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
      tf("curriculumSubjectId", "Curriculum subject ID", true), tf("code", "Code", true), tf("title", "Title", true),
      area("description", "Description"), num("difficulty", "Difficulty"), num("timeLimitSeconds", "Time limit (seconds)"),
      num("passingScore", "Passing score"), num("sortOrder", "Sort order"), num("xpReward", "XP reward"),
      ...ageRangeFields, bool("isPublished", "Published"),
    ],
    columns: [{ key: "title", label: "Quiz" }, { key: "code", label: "Code" }, { key: "passingScore", label: "Pass mark" }, { key: "isPublished", label: "Published", kind: "boolean" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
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
    fields: [tf("code", "Code", true), tf("title", "Title", true), area("description", "Description"), tf("gameType", "Game type", true), num("rewardXp", "XP reward"), num("displayOrder", "Display order"), ...ageRangeFields, bool("isActive", "Active")],
    columns: [{ key: "title", label: "Game" }, { key: "gameType", label: "Type" }, { key: "rewardXp", label: "XP" }, { key: "isActive", label: "Active", kind: "boolean" }],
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
    description: "System prompts and templates used by the AI tutor.",
    api: "/api/developer/aiPrompts",
    searchPlaceholder: "Search prompts…",
    filters: [],
    fields: [tf("code", "Code", true), tf("name", "Name", true), area("systemPrompt", "System prompt", true), area("userPromptTemplate", "User prompt template", true), num("version", "Version")],
    columns: [{ key: "name", label: "Prompt" }, { key: "code", label: "Code" }, { key: "version", label: "Version" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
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
    fields: [tf("provider", "Provider", true), tf("modelName", "Model name", true), { name: "config", label: "Config (JSON)", type: "json", help: "Never enter API keys here. Secrets stay in environment variables." }, bool("isActive", "Active")],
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
    columns: [{ key: "jobType", label: "Job" }, { key: "status", label: "Status", kind: "status" }, { key: "createdAt", label: "Created", kind: "date" }],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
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
  { href: "/developer/subjects", label: "Subjects", icon: "Library" },
  { href: "/developer/lessons", label: "Lessons", icon: "BookOpen" },
  { href: "/developer/ai-studio", label: "AI Studio", icon: "Sparkles" },
  { href: "/developer/ai-review", label: "AI Review", icon: "ClipboardCheck" },
  { href: "/developer/ai-tutor", label: "AI Tutor", icon: "Bot" },
  { href: "/developer/quizzes", label: "Quizzes", icon: "HelpCircle" },
  { href: "/developer/games", label: "Games", icon: "Gamepad2" },
  { href: "/developer/achievements", label: "Achievements", icon: "Trophy" },
  { href: "/developer/certificates", label: "Certificates", icon: "Award" },
  { href: "/developer/analytics", label: "Analytics", icon: "BarChart3" },
  { href: "/developer/notifications", label: "Notifications", icon: "Bell" },
  { href: "/developer/audit-logs", label: "Audit logs", icon: "ScrollText" },
  { href: "/developer/settings", label: "Settings", icon: "Settings" },
] as const;
