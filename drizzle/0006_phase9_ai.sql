ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `generation_type` varchar(30) NOT NULL DEFAULT 'lesson';
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `request_key` varchar(64);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `subject_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `age_group_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `prompt_code` varchar(80);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `prompt_version` int;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `model_name` varchar(120);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `tokens_input` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `tokens_output` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `tokens_total` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `progress` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `attempts` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `error_details` text;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `result_content_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `started_at` timestamp;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD COLUMN IF NOT EXISTS `completed_at` timestamp;
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD UNIQUE INDEX IF NOT EXISTS `ai_generation_jobs_request_key_unique` (`request_key`);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD INDEX IF NOT EXISTS `ai_generation_jobs_status_created_idx` (`status`, `created_at`);
--> statement-breakpoint
ALTER TABLE `ai_generation_jobs` ADD INDEX IF NOT EXISTS `ai_generation_jobs_user_created_idx` (`user_id`, `created_at`);
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `safety_status` varchar(20) NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `version` int NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `published_ref_type` varchar(30);
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `published_ref_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `published_at` timestamp;
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD COLUMN IF NOT EXISTS `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP;
--> statement-breakpoint
ALTER TABLE `ai_generated_content` MODIFY COLUMN `review_status` varchar(20) NOT NULL DEFAULT 'draft';
--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD INDEX IF NOT EXISTS `ai_generated_content_review_idx` (`review_status`, `created_at`);
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD COLUMN IF NOT EXISTS `generator_key` varchar(60);
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD COLUMN IF NOT EXISTS `category` varchar(40) NOT NULL DEFAULT 'general';
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD COLUMN IF NOT EXISTS `description` text;
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD COLUMN IF NOT EXISTS `is_active` boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD COLUMN IF NOT EXISTS `parent_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_prompts` ADD INDEX IF NOT EXISTS `ai_prompts_generator_active_idx` (`generator_key`, `is_active`);
--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD COLUMN IF NOT EXISTS `job_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD COLUMN IF NOT EXISTS `success` boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD COLUMN IF NOT EXISTS `error_details` text;
--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD INDEX IF NOT EXISTS `ai_usage_logs_user_created_idx` (`user_id`, `created_at`);
--> statement-breakpoint
ALTER TABLE `ai_usage_logs` ADD INDEX IF NOT EXISTS `ai_usage_logs_job_idx` (`job_id`);
--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD COLUMN IF NOT EXISTS `job_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD COLUMN IF NOT EXISTS `content_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `ai_safety_events` ADD INDEX IF NOT EXISTS `ai_safety_events_job_idx` (`job_id`);
--> statement-breakpoint
ALTER TABLE `questions` ADD COLUMN IF NOT EXISTS `question_type` varchar(30) NOT NULL DEFAULT 'mcq';
--> statement-breakpoint
ALTER TABLE `questions` ADD COLUMN IF NOT EXISTS `marks` int NOT NULL DEFAULT 1;
