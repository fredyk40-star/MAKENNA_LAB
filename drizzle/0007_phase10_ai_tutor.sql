CREATE TABLE IF NOT EXISTS `ai_tutor_settings` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `hourly_message_limit` int NOT NULL DEFAULT 20,
  `daily_message_limit` int NOT NULL DEFAULT 80,
  `daily_token_limit` int NOT NULL DEFAULT 120000,
  `max_history_messages` int NOT NULL DEFAULT 8,
  `retention_days` int NOT NULL DEFAULT 30,
  `max_conversation_messages` int NOT NULL DEFAULT 100,
  `moderation_enabled` boolean NOT NULL DEFAULT true,
  `updated_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
INSERT IGNORE INTO `ai_tutor_settings` (`id`, `hourly_message_limit`, `daily_message_limit`, `daily_token_limit`, `max_history_messages`, `retention_days`, `max_conversation_messages`, `moderation_enabled`) VALUES ('default', 20, 80, 120000, 8, 30, 100, true);
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD COLUMN IF NOT EXISTS `safety_status` varchar(20) NOT NULL DEFAULT 'clear';
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD COLUMN IF NOT EXISTS `message_count` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD COLUMN IF NOT EXISTS `expires_at` timestamp;
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD COLUMN IF NOT EXISTS `last_message_at` timestamp;
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD INDEX IF NOT EXISTS `ai_conversations_child_idx` (`child_id`, `created_at`);
--> statement-breakpoint
ALTER TABLE `ai_conversations` ADD INDEX IF NOT EXISTS `ai_conversations_expiry_idx` (`expires_at`);
--> statement-breakpoint
ALTER TABLE `ai_messages` ADD COLUMN IF NOT EXISTS `safety_status` varchar(20) NOT NULL DEFAULT 'clear';
--> statement-breakpoint
ALTER TABLE `ai_messages` ADD COLUMN IF NOT EXISTS `intent` varchar(40);
--> statement-breakpoint
ALTER TABLE `ai_messages` ADD COLUMN IF NOT EXISTS `sources` json;
--> statement-breakpoint
INSERT IGNORE INTO `ai_prompts` (`id`, `code`, `name`, `system_prompt`, `user_prompt_template`, `version`, `generator_key`, `category`, `description`, `is_active`, `created_at`, `updated_at`) VALUES ('ai-prompt-student-tutor-mod-v1', 'student_tutor_moderation_v1', 'Student Tutor Moderation', 'You moderate Makenna AI student chat. Block private contact details, hiding conversations from parents, sexual content, dangerous instructions, medical or psychological diagnosis, manipulation and off-topic unsafe requests. Allow normal age-appropriate educational questions about approved lessons.', '{{content}}', 1, 'student_tutor_moderation', 'safety', 'Child-safety moderation for Makenna AI tutor messages.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
