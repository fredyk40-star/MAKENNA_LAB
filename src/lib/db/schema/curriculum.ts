import { boolean, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

/**
 * CURRICULUM DOMAIN
 *
 * Ghana-aligned learning taxonomy. Official indicator codes are intentionally
 * nullable until verified NaCCA/GES documentation is onboarded; the system
 * never invents official standards, codes or indicators. Imported records keep
 * their framework version and source reference for auditability.
 */

export const curricula = mysqlTable(
  "curricula",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    framework: varchar("framework", { length: 60 }).notNull().default("makenna_core"),
    version: varchar("version", { length: 20 }).notNull().default("1.0"),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    description: text("description"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("curricula_code_unique").on(table.code),
  ],
);

export const educationLevels = mysqlTable(
  "education_levels",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 20 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    displayOrder: int("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("education_levels_code_unique").on(table.code),
  ],
);

export const classes = mysqlTable(
  "classes",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    educationLevelId: varchar("education_level_id", { length: 36 }).notNull(),
    minAge: int("min_age"),
    maxAge: int("max_age"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("classes_code_unique").on(table.code),
    foreignKey({ columns: [table.educationLevelId], foreignColumns: [educationLevels.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const ageGroups = mysqlTable(
  "age_groups",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    minAge: int("min_age").notNull(),
    maxAge: int("max_age").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("age_groups_code_unique").on(table.code),
  ],
);

export const subjects = mysqlTable(
  "subjects",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumId: varchar("curriculum_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    displayOrder: int("display_order").notNull().default(0),
    iconName: varchar("icon_name", { length: 60 }),
    color: varchar("color", { length: 30 }),
    isActive: boolean("is_active").notNull().default(true),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("subjects_curriculum_code_unique").on(table.curriculumId, table.code),
    foreignKey({ columns: [table.curriculumId], foreignColumns: [curricula.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const curriculumSubjects = mysqlTable(
  "curriculum_subjects",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumId: varchar("curriculum_id", { length: 36 }).notNull(),
    subjectId: varchar("subject_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("curriculum_subjects_unique").on(table.curriculumId, table.subjectId),
    foreignKey({ columns: [table.curriculumId], foreignColumns: [curricula.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.subjectId], foreignColumns: [subjects.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const subjectEducationLevels = mysqlTable(
  "subject_education_levels",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    subjectId: varchar("subject_id", { length: 36 }).notNull(),
    educationLevelId: varchar("education_level_id", { length: 36 }).notNull(),
    isAvailable: boolean("is_available").notNull().default(true),
    /** Level-specific learning-area name, e.g. "Numeracy" for KG mathematics. */
    displayName: varchar("display_name", { length: 120 }),
    /** Level-specific description shown on the student subject card. */
    description: text("description"),
    /** Level-specific ordering; falls back to the subject's displayOrder. */
    displayOrder: int("display_order"),
    iconName: varchar("icon_name", { length: 60 }),
    color: varchar("color", { length: 30 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("subject_education_levels_unique").on(table.subjectId, table.educationLevelId),
    foreignKey({ columns: [table.subjectId], foreignColumns: [subjects.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "subject_edu_levels_level_fk", columns: [table.educationLevelId], foreignColumns: [educationLevels.id] }).onDelete("cascade").onUpdate("cascade"),
    index("subject_education_levels_level_idx").on(table.educationLevelId),
  ],
);

export const strands = mysqlTable(
  "strands",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumSubjectId: varchar("curriculum_subject_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("strands_curriculum_subject_code_unique").on(table.curriculumSubjectId, table.code),
    foreignKey({ columns: [table.curriculumSubjectId], foreignColumns: [curriculumSubjects.id] }).onDelete("cascade").onUpdate("cascade"),
    index("strands_curriculum_subject_idx").on(table.curriculumSubjectId),
  ],
);

export const subStrands = mysqlTable(
  "sub_strands",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    strandId: varchar("strand_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }),
    name: varchar("name", { length: 150 }).notNull(),
    description: text("description"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("sub_strands_strand_code_unique").on(table.strandId, table.code),
    foreignKey({ columns: [table.strandId], foreignColumns: [strands.id] }).onDelete("cascade").onUpdate("cascade"),
    index("sub_strands_strand_idx").on(table.strandId),
  ],
);

export const contentStandards = mysqlTable(
  "content_standards",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    subStrandId: varchar("sub_strand_id", { length: 36 }).notNull(),
    indicatorCode: varchar("indicator_code", { length: 60 }),
    description: text("description"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("content_standards_sub_strand_code_unique").on(table.subStrandId, table.indicatorCode),
    foreignKey({ columns: [table.subStrandId], foreignColumns: [subStrands.id] }).onDelete("cascade").onUpdate("cascade"),
    index("content_standards_sub_strand_idx").on(table.subStrandId),
  ],
);

export const curriculumIndicators = mysqlTable(
  "curriculum_indicators",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    contentStandardId: varchar("content_standard_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }),
    description: text("description"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("curriculum_indicators_content_standard_code_unique").on(table.contentStandardId, table.code),
    foreignKey({ name: "curriculum_indicators_cs_fk", columns: [table.contentStandardId], foreignColumns: [contentStandards.id] }).onDelete("cascade").onUpdate("cascade"),
    index("curriculum_indicators_content_standard_idx").on(table.contentStandardId),
  ],
);

export const learningObjectives = mysqlTable(
  "learning_objectives",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumIndicatorId: varchar("curriculum_indicator_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }),
    description: text("description").notNull(),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("learning_objectives_indicator_code_unique").on(table.curriculumIndicatorId, table.code),
    foreignKey({ name: "learning_objectives_indicator_fk", columns: [table.curriculumIndicatorId], foreignColumns: [curriculumIndicators.id] }).onDelete("cascade").onUpdate("cascade"),
    index("learning_objectives_indicator_idx").on(table.curriculumIndicatorId),
  ],
);

/** Audit record for every controlled curriculum CSV import. */
export const curriculumImports = mysqlTable(
  "curriculum_imports",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumId: varchar("curriculum_id", { length: 36 }).notNull(),
    framework: varchar("framework", { length: 60 }).notNull(),
    version: varchar("version", { length: 20 }).notNull(),
    sourceReference: text("source_reference").notNull(),
    sourceUrl: text("source_url"),
    importedBy: varchar("imported_by", { length: 36 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("completed"),
    rowCount: int("row_count").notNull().default(0),
    createdCount: int("created_count").notNull().default(0),
    duplicateCount: int("duplicate_count").notNull().default(0),
    errorCount: int("error_count").notNull().default(0),
    summary: json("summary"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.curriculumId], foreignColumns: [curricula.id] }).onDelete("cascade").onUpdate("cascade"),
    index("curriculum_imports_curriculum_idx").on(table.curriculumId),
  ],
);
