ALTER TABLE `curricula` ADD COLUMN IF NOT EXISTS `framework` varchar(60) NOT NULL DEFAULT 'makenna_core';--> statement-breakpoint
ALTER TABLE `curricula` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `curricula` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `classes` ADD COLUMN IF NOT EXISTS `min_age` int;--> statement-breakpoint
ALTER TABLE `classes` ADD COLUMN IF NOT EXISTS `max_age` int;--> statement-breakpoint
ALTER TABLE `strands` ADD COLUMN IF NOT EXISTS `code` varchar(60);--> statement-breakpoint
ALTER TABLE `strands` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `strands` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `sub_strands` ADD COLUMN IF NOT EXISTS `code` varchar(60);--> statement-breakpoint
ALTER TABLE `sub_strands` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `sub_strands` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `content_standards` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `content_standards` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD COLUMN IF NOT EXISTS `code` varchar(60);--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD COLUMN IF NOT EXISTS `source_reference` text;--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD COLUMN IF NOT EXISTS `source_url` text;--> statement-breakpoint
ALTER TABLE `lesson_sections` ADD COLUMN IF NOT EXISTS `examples` text;--> statement-breakpoint
ALTER TABLE `curricula` ADD INDEX IF NOT EXISTS `curricula_framework_idx` (`framework`);--> statement-breakpoint
ALTER TABLE `strands` ADD UNIQUE INDEX IF NOT EXISTS `strands_curriculum_subject_code_unique` (`curriculum_subject_id`, `code`);--> statement-breakpoint
ALTER TABLE `sub_strands` ADD UNIQUE INDEX IF NOT EXISTS `sub_strands_strand_code_unique` (`strand_id`, `code`);--> statement-breakpoint
ALTER TABLE `content_standards` ADD UNIQUE INDEX IF NOT EXISTS `content_standards_sub_strand_code_unique` (`sub_strand_id`, `indicator_code`);--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD UNIQUE INDEX IF NOT EXISTS `curriculum_indicators_content_standard_code_unique` (`content_standard_id`, `code`);--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD UNIQUE INDEX IF NOT EXISTS `learning_objectives_indicator_code_unique` (`curriculum_indicator_id`, `code`);--> statement-breakpoint
ALTER TABLE `lessons` ADD INDEX IF NOT EXISTS `lessons_status_idx` (`status`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lesson_classes` (
  `id` varchar(36) NOT NULL,
  `lesson_id` varchar(36) NOT NULL,
  `class_id` varchar(36) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `lesson_classes_id` PRIMARY KEY (`id`),
  CONSTRAINT `lesson_classes_unique` UNIQUE (`lesson_id`, `class_id`)
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lesson_exercises` (
  `id` varchar(36) NOT NULL,
  `lesson_id` varchar(36) NOT NULL,
  `section_id` varchar(36),
  `position` int NOT NULL,
  `prompt` text NOT NULL,
  `expected_answer` text,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `lesson_exercises_id` PRIMARY KEY (`id`)
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lesson_objectives` (
  `id` varchar(36) NOT NULL,
  `lesson_id` varchar(36) NOT NULL,
  `curriculum_indicator_id` varchar(36),
  `learning_objective_id` varchar(36),
  `position` int NOT NULL,
  `description` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `lesson_objectives_id` PRIMARY KEY (`id`)
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lesson_curriculum_mappings` (
  `id` varchar(36) NOT NULL,
  `lesson_id` varchar(36) NOT NULL,
  `curriculum_id` varchar(36) NOT NULL,
  `curriculum_subject_id` varchar(36) NOT NULL,
  `strand_id` varchar(36),
  `sub_strand_id` varchar(36),
  `content_standard_id` varchar(36),
  `curriculum_indicator_id` varchar(36),
  `learning_objective_id` varchar(36),
  `source_reference` text,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `lesson_curriculum_mappings_id` PRIMARY KEY (`id`)
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `curriculum_imports` (
  `id` varchar(36) NOT NULL,
  `curriculum_id` varchar(36) NOT NULL,
  `framework` varchar(60) NOT NULL,
  `version` varchar(20) NOT NULL,
  `source_reference` text NOT NULL,
  `source_url` text,
  `imported_by` varchar(36) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'completed',
  `row_count` int NOT NULL DEFAULT 0,
  `created_count` int NOT NULL DEFAULT 0,
  `duplicate_count` int NOT NULL DEFAULT 0,
  `error_count` int NOT NULL DEFAULT 0,
  `summary` json,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `curriculum_imports_id` PRIMARY KEY (`id`)
);--> statement-breakpoint
ALTER TABLE `lesson_classes` ADD INDEX IF NOT EXISTS `lesson_classes_class_idx` (`class_id`);--> statement-breakpoint
ALTER TABLE `lesson_classes` ADD CONSTRAINT `lesson_classes_lesson_id_lessons_id_fk` FOREIGN KEY IF NOT EXISTS (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_classes` ADD CONSTRAINT `lesson_classes_class_id_classes_id_fk` FOREIGN KEY IF NOT EXISTS (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_exercises` ADD INDEX IF NOT EXISTS `lesson_exercises_lesson_idx` (`lesson_id`);--> statement-breakpoint
ALTER TABLE `lesson_exercises` ADD CONSTRAINT `lesson_exercises_lesson_id_lessons_id_fk` FOREIGN KEY IF NOT EXISTS (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_exercises` ADD CONSTRAINT `lesson_exercises_section_id_lesson_sections_id_fk` FOREIGN KEY IF NOT EXISTS (`section_id`) REFERENCES `lesson_sections`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD INDEX IF NOT EXISTS `lesson_objectives_lesson_idx` (`lesson_id`);--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_lesson_id_lessons_id_fk` FOREIGN KEY IF NOT EXISTS (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_indicator_fk` FOREIGN KEY IF NOT EXISTS (`curriculum_indicator_id`) REFERENCES `curriculum_indicators`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_objective_fk` FOREIGN KEY IF NOT EXISTS (`learning_objective_id`) REFERENCES `learning_objectives`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD INDEX IF NOT EXISTS `lesson_curriculum_mappings_lesson_idx` (`lesson_id`);--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_lesson_fk` FOREIGN KEY IF NOT EXISTS (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_curriculum_fk` FOREIGN KEY IF NOT EXISTS (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_subject_fk` FOREIGN KEY IF NOT EXISTS (`curriculum_subject_id`) REFERENCES `curriculum_subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_strand_fk` FOREIGN KEY IF NOT EXISTS (`strand_id`) REFERENCES `strands`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_substrand_fk` FOREIGN KEY IF NOT EXISTS (`sub_strand_id`) REFERENCES `sub_strands`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_standard_fk` FOREIGN KEY IF NOT EXISTS (`content_standard_id`) REFERENCES `content_standards`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_indicator_fk` FOREIGN KEY IF NOT EXISTS (`curriculum_indicator_id`) REFERENCES `curriculum_indicators`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_objective_fk` FOREIGN KEY IF NOT EXISTS (`learning_objective_id`) REFERENCES `learning_objectives`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `curriculum_imports` ADD INDEX IF NOT EXISTS `curriculum_imports_curriculum_idx` (`curriculum_id`);--> statement-breakpoint
ALTER TABLE `curriculum_imports` ADD CONSTRAINT `curriculum_imports_curriculum_id_curricula_id_fk` FOREIGN KEY IF NOT EXISTS (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;
