CREATE TABLE `consent_receipts` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`parent_id` varchar(36) NOT NULL,
	`action` varchar(20) NOT NULL,
	`consent_version` varchar(20) NOT NULL,
	`purposes` json,
	`policy_hash` varchar(64),
	`actor_id` varchar(36) NOT NULL,
	`ip_address` varchar(45),
	`user_agent` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consent_receipts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `sessions` ADD `token_version` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `consent_receipts_child_id_idx` ON `consent_receipts` (`child_id`);--> statement-breakpoint
CREATE INDEX `consent_receipts_parent_id_idx` ON `consent_receipts` (`parent_id`);--> statement-breakpoint
CREATE INDEX `ai_messages_content_hash_idx` ON `ai_messages` (`content_hash`);