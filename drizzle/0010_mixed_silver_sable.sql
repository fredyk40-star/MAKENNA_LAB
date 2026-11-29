CREATE TABLE `curriculum_imports` (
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
	CONSTRAINT `curriculum_imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_classes` (
	`id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_classes_id` PRIMARY KEY(`id`),
	CONSTRAINT `lesson_classes_unique` UNIQUE(`lesson_id`,`class_id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_curriculum_mappings` (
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
	CONSTRAINT `lesson_curriculum_mappings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_exercises` (
	`id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`section_id` varchar(36),
	`position` int NOT NULL,
	`prompt` text NOT NULL,
	`expected_answer` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_exercises_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_objectives` (
	`id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`curriculum_indicator_id` varchar(36),
	`learning_objective_id` varchar(36),
	`position` int NOT NULL,
	`description` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_objectives_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_tutor_settings` (
	`id` varchar(36) NOT NULL,
	`hourly_message_limit` int NOT NULL DEFAULT 20,
	`daily_message_limit` int NOT NULL DEFAULT 80,
	`daily_token_limit` int NOT NULL DEFAULT 120000,
	`max_history_messages` int NOT NULL DEFAULT 8,
	`retention_days` int NOT NULL DEFAULT 30,
	`max_conversation_messages` int NOT NULL DEFAULT 100,
	`moderation_enabled` boolean NOT NULL DEFAULT true,
	`updated_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_tutor_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `question_matches` (
	`id` varchar(36) NOT NULL,
	`question_id` varchar(36) NOT NULL,
	`position` int NOT NULL,
	`prompt_text` text NOT NULL,
	`answer_text` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `question_matches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `badges` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(150) NOT NULL,
	`description` text,
	`icon_name` varchar(60),
	`criteria` json,
	`reward_xp` int NOT NULL DEFAULT 0,
	`reward_stars` int NOT NULL DEFAULT 0,
	`min_age` int NOT NULL DEFAULT 5,
	`max_age` int NOT NULL DEFAULT 15,
	`display_order` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `badges_id` PRIMARY KEY(`id`),
	CONSTRAINT `badges_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `certificate_templates` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`description` text,
	`criteria` json,
	`is_active` boolean NOT NULL DEFAULT true,
	`display_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificate_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `certificate_templates_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `daily_challenge_claims` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`challenge_id` varchar(36) NOT NULL,
	`claim_date` varchar(10) NOT NULL,
	`xp_awarded` int NOT NULL DEFAULT 0,
	`stars_awarded` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `daily_challenge_claims_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_challenge_claims_unique` UNIQUE(`child_id`,`challenge_id`,`claim_date`)
);
--> statement-breakpoint
CREATE TABLE `game_sessions` (
	`id` varchar(36) NOT NULL,
	`game_id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`client_session_id` varchar(100) NOT NULL,
	`payload` json,
	`score` int NOT NULL DEFAULT 0,
	`correct_count` int NOT NULL DEFAULT 0,
	`total_count` int NOT NULL DEFAULT 0,
	`duration_seconds` int NOT NULL DEFAULT 0,
	`xp_awarded` int NOT NULL DEFAULT 0,
	`stars_awarded` int NOT NULL DEFAULT 0,
	`result_data` json,
	`status` varchar(20) NOT NULL DEFAULT 'in_progress',
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `game_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `game_sessions_idempotency_unique` UNIQUE(`child_id`,`game_id`,`client_session_id`)
);
--> statement-breakpoint
CREATE TABLE `reward_rules` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`action_key` varchar(60) NOT NULL,
	`description` text,
	`xp_amount` int NOT NULL DEFAULT 0,
	`stars_amount` int NOT NULL DEFAULT 0,
	`max_per_day` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reward_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `reward_rules_code_unique` UNIQUE(`code`),
	CONSTRAINT `reward_rules_action_unique` UNIQUE(`action_key`)
);
--> statement-breakpoint
CREATE TABLE `student_badges` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`badge_id` varchar(36) NOT NULL,
	`evidence` json,
	`unlocked_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_badges_id` PRIMARY KEY(`id`),
	CONSTRAINT `student_badges_child_badge_unique` UNIQUE(`child_id`,`badge_id`)
);
--> statement-breakpoint
CREATE TABLE `student_streaks` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`current_streak` int NOT NULL DEFAULT 0,
	`longest_streak` int NOT NULL DEFAULT 0,
	`last_activity_date` varchar(10),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_streaks_id` PRIMARY KEY(`id`),
	CONSTRAINT `student_streaks_child_unique` UNIQUE(`child_id`)
);
--> statement-breakpoint
CREATE TABLE `student_notifications` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`type` varchar(40) NOT NULL,
	`title` varchar(150) NOT NULL,
	`body` text,
	`read` boolean NOT NULL DEFAULT false,
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `admin_setup_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `admin_setup_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_setup_tokens_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `auth_mfa_challenges` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`purpose` varchar(20) NOT NULL DEFAULT 'login',
	`expires_at` timestamp NOT NULL,
	`consumed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auth_mfa_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_mfa_challenges_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `permission_definitions` (
	`id` varchar(36) NOT NULL,
	`code` varchar(100) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permission_definitions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permission_definitions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `resource_assets` (
	`id` varchar(36) NOT NULL,
	`file_name` varchar(200) NOT NULL,
	`mime_type` varchar(120) NOT NULL,
	`size_bytes` int NOT NULL,
	`content_base64` longtext NOT NULL,
	`blob_url` varchar(1000),
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `resource_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` varchar(36) NOT NULL,
	`role_id` varchar(36) NOT NULL,
	`permission_code` varchar(100) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permissions_unique` UNIQUE(`role_id`,`permission_code`)
);
--> statement-breakpoint
CREATE TABLE `super_admin_mfa` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`secret_ciphertext` text NOT NULL,
	`recovery_codes` json,
	`enrolled_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `super_admin_mfa_id` PRIMARY KEY(`id`),
	CONSTRAINT `super_admin_mfa_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `lessons` MODIFY COLUMN `is_published` boolean NOT NULL DEFAULT false;--> statement-breakpoint
ALTER TABLE `sessions` ADD `mfa_verified_at` timestamp;--> statement-breakpoint
ALTER TABLE `classes` ADD `min_age` int;--> statement-breakpoint
ALTER TABLE `classes` ADD `max_age` int;--> statement-breakpoint
ALTER TABLE `content_standards` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `content_standards` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `curricula` ADD `framework` varchar(60) DEFAULT 'makenna_core' NOT NULL;--> statement-breakpoint
ALTER TABLE `curricula` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `curricula` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD `code` varchar(60);--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `strands` ADD `code` varchar(60);--> statement-breakpoint
ALTER TABLE `strands` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `strands` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `sub_strands` ADD `code` varchar(60);--> statement-breakpoint
ALTER TABLE `sub_strands` ADD `source_reference` text;--> statement-breakpoint
ALTER TABLE `sub_strands` ADD `source_url` text;--> statement-breakpoint
ALTER TABLE `lesson_sections` ADD `examples` text;--> statement-breakpoint
ALTER TABLE `lessons` ADD `status` varchar(20) DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `submitted_at` timestamp;--> statement-breakpoint
ALTER TABLE `lessons` ADD `reviewed_at` timestamp;--> statement-breakpoint
ALTER TABLE `lessons` ADD `reviewed_by` varchar(36);--> statement-breakpoint
ALTER TABLE `lessons` ADD `archived_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD `safety_status` varchar(20) DEFAULT 'clear' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD `message_count` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD `expires_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD `last_message_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `review_status` varchar(20) DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `safety_status` varchar(20) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `version` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `published_ref_type` varchar(30);--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `published_ref_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `published_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `reviewed_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `reviewed_by` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `updated_at` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `generation_type` varchar(30) DEFAULT 'lesson' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `request_key` varchar(64);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `subject_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `age_group_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `prompt_code` varchar(80);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `prompt_version` int;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `model_name` varchar(120);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `tokens_input` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `tokens_output` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `tokens_total` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `progress` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `attempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `error_details` text;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `result_content_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `started_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD `completed_at` timestamp;--> statement-breakpoint
ALTER TABLE `ai_messages` ADD `safety_status` varchar(20) DEFAULT 'clear' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_messages` ADD `intent` varchar(40);--> statement-breakpoint
ALTER TABLE `ai_messages` ADD `sources` json;--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD `generator_key` varchar(60);--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD `category` varchar(40) DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD `description` text;--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD `is_active` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD `parent_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD `job_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD `content_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD `job_id` varchar(36);--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD `success` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD `error_details` text;--> statement-breakpoint
ALTER TABLE `questions` ADD `question_type` varchar(30) DEFAULT 'mcq' NOT NULL;--> statement-breakpoint
ALTER TABLE `questions` ADD `marks` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `mode` varchar(20) DEFAULT 'quiz' NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `time_limit_seconds` int;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `question_order` json;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `idempotency_key` varchar(100);--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `duration_seconds` int;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `timed_out` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `result_data` json;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD `submitted_at` timestamp;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `assessment_mode` varchar(20) DEFAULT 'quiz' NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `topic` varchar(120);--> statement-breakpoint
ALTER TABLE `quizzes` ADD `shuffle_questions` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `shuffle_options` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `max_attempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `quizzes` ADD `cooldown_minutes` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `student_answers` ADD `response_text` text;--> statement-breakpoint
ALTER TABLE `student_answers` ADD `response_data` json;--> statement-breakpoint
ALTER TABLE `student_answers` ADD `marks_awarded` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `certificates` ADD `template_id` varchar(36);--> statement-breakpoint
ALTER TABLE `certificates` ADD `reference_key` varchar(140);--> statement-breakpoint
ALTER TABLE `games` ADD `instructions` text;--> statement-breakpoint
ALTER TABLE `games` ADD `config` json;--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD `reference_key` varchar(140);--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD `balance_after` int;--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD `previous_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD `entry_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `content_standards` ADD CONSTRAINT `content_standards_sub_strand_code_unique` UNIQUE(`sub_strand_id`,`indicator_code`);--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD CONSTRAINT `curriculum_indicators_content_standard_code_unique` UNIQUE(`content_standard_id`,`code`);--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD CONSTRAINT `learning_objectives_indicator_code_unique` UNIQUE(`curriculum_indicator_id`,`code`);--> statement-breakpoint
ALTER TABLE `strands` ADD CONSTRAINT `strands_curriculum_subject_code_unique` UNIQUE(`curriculum_subject_id`,`code`);--> statement-breakpoint
ALTER TABLE `sub_strands` ADD CONSTRAINT `sub_strands_strand_code_unique` UNIQUE(`strand_id`,`code`);--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD CONSTRAINT `ai_generation_jobs_request_key_unique` UNIQUE(`request_key`);--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD CONSTRAINT `quiz_attempts_idempotency_unique` UNIQUE(`idempotency_key`);--> statement-breakpoint
ALTER TABLE `student_answers` ADD CONSTRAINT `student_answers_attempt_question_unique` UNIQUE(`quiz_attempt_id`,`question_id`);--> statement-breakpoint
ALTER TABLE `certificates` ADD CONSTRAINT `certificates_reference_key_unique` UNIQUE(`reference_key`);--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD CONSTRAINT `xp_transactions_reference_key_unique` UNIQUE(`reference_key`);--> statement-breakpoint
ALTER TABLE `curriculum_imports` ADD CONSTRAINT `curriculum_imports_curriculum_id_curricula_id_fk` FOREIGN KEY (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_classes` ADD CONSTRAINT `lesson_classes_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_classes` ADD CONSTRAINT `lesson_classes_class_id_classes_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_lesson_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_curriculum_fk` FOREIGN KEY (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_subject_fk` FOREIGN KEY (`curriculum_subject_id`) REFERENCES `curriculum_subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_strand_fk` FOREIGN KEY (`strand_id`) REFERENCES `strands`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_substrand_fk` FOREIGN KEY (`sub_strand_id`) REFERENCES `sub_strands`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_standard_fk` FOREIGN KEY (`content_standard_id`) REFERENCES `content_standards`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_indicator_fk` FOREIGN KEY (`curriculum_indicator_id`) REFERENCES `curriculum_indicators`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_mappings` ADD CONSTRAINT `lesson_cm_objective_fk` FOREIGN KEY (`learning_objective_id`) REFERENCES `learning_objectives`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_exercises` ADD CONSTRAINT `lesson_exercises_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_exercises` ADD CONSTRAINT `lesson_exercises_section_id_lesson_sections_id_fk` FOREIGN KEY (`section_id`) REFERENCES `lesson_sections`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_indicator_fk` FOREIGN KEY (`curriculum_indicator_id`) REFERENCES `curriculum_indicators`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_objectives` ADD CONSTRAINT `lesson_objectives_objective_fk` FOREIGN KEY (`learning_objective_id`) REFERENCES `learning_objectives`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `question_matches` ADD CONSTRAINT `question_matches_question_id_questions_id_fk` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `daily_challenge_claims` ADD CONSTRAINT `daily_challenge_claims_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_sessions` ADD CONSTRAINT `game_sessions_game_id_games_id_fk` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_sessions` ADD CONSTRAINT `game_sessions_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_badges` ADD CONSTRAINT `student_badges_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_badges` ADD CONSTRAINT `student_badges_badge_id_badges_id_fk` FOREIGN KEY (`badge_id`) REFERENCES `badges`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_streaks` ADD CONSTRAINT `student_streaks_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_notifications` ADD CONSTRAINT `student_notifications_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `admin_setup_tokens` ADD CONSTRAINT `admin_setup_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `auth_mfa_challenges` ADD CONSTRAINT `auth_mfa_challenges_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `super_admin_mfa` ADD CONSTRAINT `super_admin_mfa_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `curriculum_imports_curriculum_idx` ON `curriculum_imports` (`curriculum_id`);--> statement-breakpoint
CREATE INDEX `lesson_classes_class_idx` ON `lesson_classes` (`class_id`);--> statement-breakpoint
CREATE INDEX `lesson_curriculum_mappings_lesson_idx` ON `lesson_curriculum_mappings` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `lesson_exercises_lesson_idx` ON `lesson_exercises` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `lesson_objectives_lesson_idx` ON `lesson_objectives` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `question_matches_question_idx` ON `question_matches` (`question_id`);--> statement-breakpoint
CREATE INDEX `game_sessions_child_idx` ON `game_sessions` (`child_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `student_notifications_child_id_idx` ON `student_notifications` (`child_id`);--> statement-breakpoint
CREATE INDEX `admin_setup_tokens_user_id_idx` ON `admin_setup_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `auth_mfa_challenges_user_id_idx` ON `auth_mfa_challenges` (`user_id`);--> statement-breakpoint
CREATE INDEX `role_permissions_role_id_idx` ON `role_permissions` (`role_id`);--> statement-breakpoint
CREATE INDEX `lessons_status_idx` ON `lessons` (`status`);--> statement-breakpoint
CREATE INDEX `ai_conversations_child_idx` ON `ai_conversations` (`child_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_conversations_expiry_idx` ON `ai_conversations` (`expires_at`);--> statement-breakpoint
CREATE INDEX `ai_generated_content_review_idx` ON `ai_generated_content` (`review_status`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_generation_jobs_status_created_idx` ON `ai_generation_jobs` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_generation_jobs_user_created_idx` ON `ai_generation_jobs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_prompts_generator_active_idx` ON `ai_prompts` (`generator_key`,`is_active`);--> statement-breakpoint
CREATE INDEX `ai_safety_events_job_idx` ON `ai_safety_events` (`job_id`);--> statement-breakpoint
CREATE INDEX `ai_usage_logs_user_created_idx` ON `ai_usage_logs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_usage_logs_job_idx` ON `ai_usage_logs` (`job_id`);