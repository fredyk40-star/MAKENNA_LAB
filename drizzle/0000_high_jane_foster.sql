CREATE TABLE `admin_permissions` (
	`id` varchar(36) NOT NULL,
	`admin_user_id` varchar(36) NOT NULL,
	`permission_code` varchar(100) NOT NULL,
	`granted_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `admin_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_permissions_unique` UNIQUE(`admin_user_id`,`permission_code`)
);
--> statement-breakpoint
CREATE TABLE `email_verifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`verified_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_verifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_verifications_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`ip_address` varchar(45) NOT NULL,
	`user_agent` text,
	`success` boolean NOT NULL DEFAULT false,
	`attempted_at` timestamp NOT NULL DEFAULT (now()),
	`locked_until` timestamp,
	CONSTRAINT `login_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_resets_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` varchar(36) NOT NULL,
	`code` varchar(50) NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`ip_address` varchar(45),
	`user_agent` text,
	`expires_at` timestamp NOT NULL,
	`last_seen_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `user_roles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`role_id` varchar(36) NOT NULL,
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_roles_user_role_unique` UNIQUE(`user_id`,`role_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`pin_hash` varchar(255),
	`full_name` varchar(120),
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`email_verified_at` timestamp,
	`last_login_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `child_preferences` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_preferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_preferences_child_key_unique` UNIQUE(`child_id`,`key`)
);
--> statement-breakpoint
CREATE TABLE `child_settings` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_settings_child_key_unique` UNIQUE(`child_id`,`key`)
);
--> statement-breakpoint
CREATE TABLE `children` (
	`id` varchar(36) NOT NULL,
	`parent_id` varchar(36) NOT NULL,
	`first_name` varchar(80) NOT NULL,
	`last_name` varchar(80),
	`age_years` int NOT NULL,
	`avatar_color` varchar(20),
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `children_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parent_consents` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`parent_id` varchar(36) NOT NULL,
	`consent_version` varchar(20) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`granted_at` timestamp,
	`revoked_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parent_consents_id` PRIMARY KEY(`id`),
	CONSTRAINT `parent_consents_child_version_unique` UNIQUE(`child_id`,`consent_version`)
);
--> statement-breakpoint
CREATE TABLE `parent_profiles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`full_name` varchar(120) NOT NULL,
	`relationship_code` varchar(50) NOT NULL DEFAULT 'parent',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parent_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `parent_profiles_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `age_groups` (
	`id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(100) NOT NULL,
	`min_age` int NOT NULL,
	`max_age` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `age_groups_id` PRIMARY KEY(`id`),
	CONSTRAINT `age_groups_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `classes` (
	`id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(150) NOT NULL,
	`education_level_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `classes_id` PRIMARY KEY(`id`),
	CONSTRAINT `classes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `content_standards` (
	`id` varchar(36) NOT NULL,
	`sub_strand_id` varchar(36) NOT NULL,
	`indicator_code` varchar(60),
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `content_standards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `curricula` (
	`id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(150) NOT NULL,
	`version` varchar(20) NOT NULL DEFAULT '1.0',
	`status` varchar(20) NOT NULL DEFAULT 'draft',
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `curricula_id` PRIMARY KEY(`id`),
	CONSTRAINT `curricula_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `curriculum_indicators` (
	`id` varchar(36) NOT NULL,
	`content_standard_id` varchar(36) NOT NULL,
	`code` varchar(60),
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `curriculum_indicators_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `curriculum_subjects` (
	`id` varchar(36) NOT NULL,
	`curriculum_id` varchar(36) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `curriculum_subjects_id` PRIMARY KEY(`id`),
	CONSTRAINT `curriculum_subjects_unique` UNIQUE(`curriculum_id`,`subject_id`)
);
--> statement-breakpoint
CREATE TABLE `education_levels` (
	`id` varchar(36) NOT NULL,
	`code` varchar(20) NOT NULL,
	`name` varchar(100) NOT NULL,
	`display_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `education_levels_id` PRIMARY KEY(`id`),
	CONSTRAINT `education_levels_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `learning_objectives` (
	`id` varchar(36) NOT NULL,
	`curriculum_indicator_id` varchar(36) NOT NULL,
	`description` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_objectives_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `strands` (
	`id` varchar(36) NOT NULL,
	`curriculum_subject_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `strands_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sub_strands` (
	`id` varchar(36) NOT NULL,
	`strand_id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sub_strands_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subjects` (
	`id` varchar(36) NOT NULL,
	`curriculum_id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `subjects_id` PRIMARY KEY(`id`),
	CONSTRAINT `subjects_curriculum_code_unique` UNIQUE(`curriculum_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `lesson_curriculum_map` (
	`id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`curriculum_subject_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_curriculum_map_id` PRIMARY KEY(`id`),
	CONSTRAINT `lesson_curriculum_map_unique` UNIQUE(`lesson_id`,`curriculum_subject_id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_progress` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'not_started',
	`progress_percent` int NOT NULL DEFAULT 0,
	`started_at` timestamp,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `lesson_progress_child_lesson_unique` UNIQUE(`child_id`,`lesson_id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_resources` (
	`id` varchar(36) NOT NULL,
	`lesson_section_id` varchar(36) NOT NULL,
	`type` varchar(30) NOT NULL,
	`url` text NOT NULL,
	`title` varchar(200),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_resources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_reviews` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`rating` int NOT NULL,
	`comment` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_sections` (
	`id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`position` int NOT NULL,
	`title` varchar(200) NOT NULL,
	`content` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_sections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lessons` (
	`id` varchar(36) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`description` text,
	`difficulty` int NOT NULL DEFAULT 1,
	`estimated_minutes` int NOT NULL DEFAULT 15,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lessons_id` PRIMARY KEY(`id`),
	CONSTRAINT `lessons_subject_code_unique` UNIQUE(`subject_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `ai_conversations` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_generated_content` (
	`id` varchar(36) NOT NULL,
	`job_id` varchar(36) NOT NULL,
	`content_type` varchar(30) NOT NULL,
	`content` json NOT NULL,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_generated_content_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_generation_jobs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`job_type` varchar(40) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'queued',
	`payload` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_generation_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_messages` (
	`id` varchar(36) NOT NULL,
	`conversation_id` varchar(36) NOT NULL,
	`role` varchar(20) NOT NULL,
	`content` text NOT NULL,
	`model_name` varchar(120),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_model_configs` (
	`id` varchar(36) NOT NULL,
	`provider` varchar(60) NOT NULL,
	`model_name` varchar(120) NOT NULL,
	`config` json,
	`is_active` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_model_configs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_prompts` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`name` varchar(120) NOT NULL,
	`system_prompt` text NOT NULL,
	`user_prompt_template` text NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_prompts_id` PRIMARY KEY(`id`),
	CONSTRAINT `ai_prompts_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `ai_safety_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`event_type` varchar(40) NOT NULL,
	`severity` varchar(20) NOT NULL,
	`details` json,
	`resolved` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_safety_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_usage_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`model_name` varchar(120) NOT NULL,
	`operation` varchar(40) NOT NULL,
	`input_tokens` int NOT NULL DEFAULT 0,
	`output_tokens` int NOT NULL DEFAULT 0,
	`cost_usd` double NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_usage_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `question_options` (
	`id` varchar(36) NOT NULL,
	`question_id` varchar(36) NOT NULL,
	`position` int NOT NULL,
	`content` text NOT NULL,
	`is_correct` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `question_options_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` varchar(36) NOT NULL,
	`quiz_id` varchar(36) NOT NULL,
	`position` int NOT NULL,
	`prompt` text NOT NULL,
	`explanation` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `questions_id` PRIMARY KEY(`id`),
	CONSTRAINT `questions_quiz_position_unique` UNIQUE(`quiz_id`,`position`)
);
--> statement-breakpoint
CREATE TABLE `quiz_attempts` (
	`id` varchar(36) NOT NULL,
	`quiz_id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'in_progress',
	`score` double NOT NULL DEFAULT 0,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quiz_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quizzes` (
	`id` varchar(36) NOT NULL,
	`curriculum_subject_id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`description` text,
	`difficulty` int NOT NULL DEFAULT 1,
	`time_limit_seconds` int,
	`passing_score` double NOT NULL DEFAULT 60,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quizzes_id` PRIMARY KEY(`id`),
	CONSTRAINT `quizzes_subject_code_unique` UNIQUE(`curriculum_subject_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `student_answers` (
	`id` varchar(36) NOT NULL,
	`quiz_attempt_id` varchar(36) NOT NULL,
	`question_id` varchar(36) NOT NULL,
	`selected_option_id` varchar(36),
	`is_correct` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `achievements` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(150) NOT NULL,
	`description` text,
	`icon_name` varchar(60),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `achievements_id` PRIMARY KEY(`id`),
	CONSTRAINT `achievements_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `certificates` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`code` varchar(80) NOT NULL,
	`title` varchar(200) NOT NULL,
	`issued_at` timestamp NOT NULL,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificates_id` PRIMARY KEY(`id`),
	CONSTRAINT `certificates_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `game_scores` (
	`id` varchar(36) NOT NULL,
	`game_id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`xp_awarded` int NOT NULL DEFAULT 0,
	`played_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `game_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `games` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`description` text,
	`reward_xp` int NOT NULL DEFAULT 10,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `games_id` PRIMARY KEY(`id`),
	CONSTRAINT `games_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `student_achievements` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`achievement_id` varchar(36) NOT NULL,
	`unlocked_at` timestamp NOT NULL DEFAULT (now()),
	`evidence` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_achievements_id` PRIMARY KEY(`id`),
	CONSTRAINT `student_achievements_child_achievement_unique` UNIQUE(`child_id`,`achievement_id`)
);
--> statement-breakpoint
CREATE TABLE `student_levels` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`level` int NOT NULL DEFAULT 1,
	`xp_total` int NOT NULL DEFAULT 0,
	`xp_to_next` int NOT NULL DEFAULT 100,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_levels_id` PRIMARY KEY(`id`),
	CONSTRAINT `student_levels_child_unique` UNIQUE(`child_id`)
);
--> statement-breakpoint
CREATE TABLE `xp_transactions` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`amount` int NOT NULL,
	`reason` varchar(100) NOT NULL,
	`reference_type` varchar(40),
	`reference_id` varchar(80),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `xp_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` varchar(36) NOT NULL,
	`code` varchar(60) NOT NULL,
	`title` varchar(150) NOT NULL,
	`body` text NOT NULL,
	`audience` varchar(30) NOT NULL DEFAULT 'all',
	`is_published` boolean NOT NULL DEFAULT false,
	`published_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`),
	CONSTRAINT `announcements_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`actor_type` varchar(20) NOT NULL,
	`actor_id` varchar(80) NOT NULL,
	`action` varchar(80) NOT NULL,
	`entity_type` varchar(60) NOT NULL,
	`entity_id` varchar(80) NOT NULL,
	`details` json,
	`ip_address` varchar(45),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `data_deletion_requests` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`requested_by` varchar(80) NOT NULL,
	`reason` text,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`requested_at` timestamp NOT NULL DEFAULT (now()),
	`processed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `data_deletion_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `feature_flags` (
	`id` varchar(36) NOT NULL,
	`key` varchar(100) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`rollout_percent` int NOT NULL DEFAULT 0,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `feature_flags_id` PRIMARY KEY(`id`),
	CONSTRAINT `feature_flags_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`type` varchar(40) NOT NULL,
	`title` varchar(150) NOT NULL,
	`body` text,
	`read` boolean NOT NULL DEFAULT false,
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`id` varchar(36) NOT NULL,
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `system_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `system_settings_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
ALTER TABLE `admin_permissions` ADD CONSTRAINT `admin_permissions_admin_user_id_users_id_fk` FOREIGN KEY (`admin_user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `email_verifications` ADD CONSTRAINT `email_verifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `password_resets` ADD CONSTRAINT `password_resets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_preferences` ADD CONSTRAINT `child_preferences_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_settings` ADD CONSTRAINT `child_settings_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `children` ADD CONSTRAINT `children_parent_id_parent_profiles_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `parent_profiles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `parent_consents` ADD CONSTRAINT `parent_consents_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `parent_consents` ADD CONSTRAINT `parent_consents_parent_id_parent_profiles_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `parent_profiles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `parent_profiles` ADD CONSTRAINT `parent_profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `classes` ADD CONSTRAINT `classes_education_level_id_education_levels_id_fk` FOREIGN KEY (`education_level_id`) REFERENCES `education_levels`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `content_standards` ADD CONSTRAINT `content_standards_sub_strand_id_sub_strands_id_fk` FOREIGN KEY (`sub_strand_id`) REFERENCES `sub_strands`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `curriculum_indicators` ADD CONSTRAINT `curriculum_indicators_cs_fk` FOREIGN KEY (`content_standard_id`) REFERENCES `content_standards`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `curriculum_subjects` ADD CONSTRAINT `curriculum_subjects_curriculum_id_curricula_id_fk` FOREIGN KEY (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `curriculum_subjects` ADD CONSTRAINT `curriculum_subjects_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `learning_objectives` ADD CONSTRAINT `learning_objectives_indicator_fk` FOREIGN KEY (`curriculum_indicator_id`) REFERENCES `curriculum_indicators`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `strands` ADD CONSTRAINT `strands_curriculum_subject_id_curriculum_subjects_id_fk` FOREIGN KEY (`curriculum_subject_id`) REFERENCES `curriculum_subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `sub_strands` ADD CONSTRAINT `sub_strands_strand_id_strands_id_fk` FOREIGN KEY (`strand_id`) REFERENCES `strands`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `subjects` ADD CONSTRAINT `subjects_curriculum_id_curricula_id_fk` FOREIGN KEY (`curriculum_id`) REFERENCES `curricula`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_map` ADD CONSTRAINT `lesson_curriculum_map_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_curriculum_map` ADD CONSTRAINT `lesson_curriculum_map_cs_fk` FOREIGN KEY (`curriculum_subject_id`) REFERENCES `curriculum_subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_progress` ADD CONSTRAINT `lesson_progress_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_progress` ADD CONSTRAINT `lesson_progress_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_resources` ADD CONSTRAINT `lesson_resources_lesson_section_id_lesson_sections_id_fk` FOREIGN KEY (`lesson_section_id`) REFERENCES `lesson_sections`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_reviews` ADD CONSTRAINT `lesson_reviews_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_reviews` ADD CONSTRAINT `lesson_reviews_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lesson_sections` ADD CONSTRAINT `lesson_sections_lesson_id_lessons_id_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `lessons` ADD CONSTRAINT `lessons_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD CONSTRAINT `ai_generated_content_job_id_ai_generation_jobs_id_fk` FOREIGN KEY (`job_id`) REFERENCES `ai_generation_jobs`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD CONSTRAINT `ai_generation_jobs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_messages` ADD CONSTRAINT `ai_messages_conversation_id_ai_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD CONSTRAINT `ai_safety_events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD CONSTRAINT `ai_usage_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `question_options` ADD CONSTRAINT `question_options_question_id_questions_id_fk` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `questions` ADD CONSTRAINT `questions_quiz_id_quizzes_id_fk` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD CONSTRAINT `quiz_attempts_quiz_id_quizzes_id_fk` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `quiz_attempts` ADD CONSTRAINT `quiz_attempts_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `quizzes` ADD CONSTRAINT `quizzes_curriculum_subject_id_curriculum_subjects_id_fk` FOREIGN KEY (`curriculum_subject_id`) REFERENCES `curriculum_subjects`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_answers` ADD CONSTRAINT `student_answers_quiz_attempt_id_quiz_attempts_id_fk` FOREIGN KEY (`quiz_attempt_id`) REFERENCES `quiz_attempts`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_answers` ADD CONSTRAINT `student_answers_question_id_questions_id_fk` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_answers` ADD CONSTRAINT `student_answers_selected_option_id_question_options_id_fk` FOREIGN KEY (`selected_option_id`) REFERENCES `question_options`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `certificates` ADD CONSTRAINT `certificates_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_scores` ADD CONSTRAINT `game_scores_game_id_games_id_fk` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_scores` ADD CONSTRAINT `game_scores_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_achievements` ADD CONSTRAINT `student_achievements_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_achievements` ADD CONSTRAINT `student_achievements_achievement_id_achievements_id_fk` FOREIGN KEY (`achievement_id`) REFERENCES `achievements`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `student_levels` ADD CONSTRAINT `student_levels_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `xp_transactions` ADD CONSTRAINT `xp_transactions_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `data_deletion_requests` ADD CONSTRAINT `data_deletion_requests_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `email_verifications_user_id_idx` ON `email_verifications` (`user_id`);--> statement-breakpoint
CREATE INDEX `login_attempts_email_time_idx` ON `login_attempts` (`email`,`attempted_at`);--> statement-breakpoint
CREATE INDEX `password_resets_user_id_idx` ON `password_resets` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `users_email_idx` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `children_parent_id_idx` ON `children` (`parent_id`);--> statement-breakpoint
CREATE INDEX `content_standards_sub_strand_idx` ON `content_standards` (`sub_strand_id`);--> statement-breakpoint
CREATE INDEX `curriculum_indicators_content_standard_idx` ON `curriculum_indicators` (`content_standard_id`);--> statement-breakpoint
CREATE INDEX `learning_objectives_indicator_idx` ON `learning_objectives` (`curriculum_indicator_id`);--> statement-breakpoint
CREATE INDEX `strands_curriculum_subject_idx` ON `strands` (`curriculum_subject_id`);--> statement-breakpoint
CREATE INDEX `sub_strands_strand_idx` ON `sub_strands` (`strand_id`);--> statement-breakpoint
CREATE INDEX `lesson_resources_section_idx` ON `lesson_resources` (`lesson_section_id`);--> statement-breakpoint
CREATE INDEX `lesson_sections_lesson_idx` ON `lesson_sections` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `ai_conversations_user_id_idx` ON `ai_conversations` (`user_id`);--> statement-breakpoint
CREATE INDEX `ai_generation_jobs_user_id_idx` ON `ai_generation_jobs` (`user_id`);--> statement-breakpoint
CREATE INDEX `ai_messages_conversation_idx` ON `ai_messages` (`conversation_id`);--> statement-breakpoint
CREATE INDEX `ai_safety_events_user_id_idx` ON `ai_safety_events` (`user_id`);--> statement-breakpoint
CREATE INDEX `ai_usage_logs_user_id_idx` ON `ai_usage_logs` (`user_id`);--> statement-breakpoint
CREATE INDEX `question_options_question_idx` ON `question_options` (`question_id`);--> statement-breakpoint
CREATE INDEX `quiz_attempts_child_quiz_idx` ON `quiz_attempts` (`child_id`,`quiz_id`);--> statement-breakpoint
CREATE INDEX `student_answers_attempt_idx` ON `student_answers` (`quiz_attempt_id`);--> statement-breakpoint
CREATE INDEX `game_scores_child_id_idx` ON `game_scores` (`child_id`);--> statement-breakpoint
CREATE INDEX `xp_transactions_child_id_idx` ON `xp_transactions` (`child_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `data_deletion_requests_user_id_idx` ON `data_deletion_requests` (`user_id`);--> statement-breakpoint
CREATE INDEX `notifications_user_id_idx` ON `notifications` (`user_id`);