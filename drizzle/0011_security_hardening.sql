CREATE TABLE `deletion_completions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`child_id` varchar(36),
	`action` varchar(40) NOT NULL,
	`details` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deletion_completions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rate_limit_buckets` (
	`bucket_key` varchar(255) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`expires_at_ms` bigint NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rate_limit_buckets_bucket_key` PRIMARY KEY(`bucket_key`)
);
--> statement-breakpoint
UPDATE `ai_conversations` SET `expires_at` = `created_at` WHERE `expires_at` IS NULL;--> statement-breakpoint
ALTER TABLE `ai_conversations` MODIFY COLUMN `expires_at` timestamp NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `token_version` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `totp_counter` bigint;--> statement-breakpoint
ALTER TABLE `parent_consents` ADD `purposes` json;--> statement-breakpoint
ALTER TABLE `parent_consents` ADD `policy_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `parent_consents` ADD `ip_address` varchar(45);--> statement-breakpoint
ALTER TABLE `parent_consents` ADD `user_agent` text;--> statement-breakpoint
ALTER TABLE `ai_generated_content` ADD `content_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `ai_messages` ADD `content_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `data_deletion_requests` ADD `child_id` varchar(36);--> statement-breakpoint
ALTER TABLE `data_deletion_requests` ADD `deletion_type` varchar(20) DEFAULT 'account' NOT NULL;--> statement-breakpoint
ALTER TABLE `data_deletion_requests` ADD `confirmation` text;--> statement-breakpoint
CREATE INDEX `deletion_completions_user_id_idx` ON `deletion_completions` (`user_id`);--> statement-breakpoint
CREATE INDEX `deletion_completions_child_id_idx` ON `deletion_completions` (`child_id`);--> statement-breakpoint
CREATE INDEX `rate_limit_buckets_expiry_idx` ON `rate_limit_buckets` (`expires_at_ms`);--> statement-breakpoint
ALTER TABLE `data_deletion_requests` ADD CONSTRAINT `data_deletion_requests_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `audit_logs_created_at_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `data_deletion_requests_child_id_idx` ON `data_deletion_requests` (`child_id`);--> statement-breakpoint
CREATE INDEX `notifications_user_read_created_idx` ON `notifications` (`user_id`,`read`,`created_at`);--> statement-breakpoint
CREATE INDEX `student_notifications_child_read_created_idx` ON `student_notifications` (`child_id`,`read`,`created_at`);